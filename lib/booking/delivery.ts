import { randomUUID } from "node:crypto";
import { SITE } from "../site.ts";
import { db, hostToken, managementToken, type Entry } from "./store.ts";
import { ProviderError, sendNotice, syncLead, type Booking, type Lead } from "./providers.ts";

function crmEnabled() {
  return !!process.env.CLICKUP_API_TOKEN && !!process.env.CLICKUP_LIST_ID;
}

// Resend returns the same delivery ID on an identical contact form retry.
export async function recordEnquiry(lead: Lead, delivery: string) {
  if (!crmEnabled()) return;
  const sql = db();
  const [entry] = await sql`insert into icc_leads (id,contact_delivery,state,lead)
    values (${randomUUID()},${delivery},'enquiry',${sql.json(lead)})
    on conflict (contact_delivery) do nothing returning id`;
  if (entry) await deliver(entry.id);
}

function details(entry: Entry): Booking {
  return {
    ...entry.lead, id: entry.id, token: managementToken(entry.id), slot: entry.slot.toISOString(),
    joinUrl: entry.join_url, hostUrl: `${SITE.url}/api/demo-host/?t=${hostToken(entry.id)}`, version: entry.version, updatedAt: entry.updated_at.toISOString(),
  };
}

// Lock only this lead to serialize sends with edits and cron. Durable flags keep
// failed deliveries retryable without running the Zoom command again.
export async function deliver(id: string, reminders = false) {
  try {
    await db().begin(async sql => {
      const [row] = await sql<Entry[]>`select * from icc_leads where id=${id}
        and state in ('enquiry','confirmed','cancelled') for update skip locked`;
      if (!row) return;
      const cancelled = row.state === "cancelled";
      const booking = row.state === "enquiry" ? undefined : details(row);
      if (booking) {
        const kind = cancelled ? "cancelled" : row.version === 1 ? "confirmed" : "moved";
        for (const audience of ["guest", "host"] as const) {
          const flag = audience === "guest" ? "guest_pending" : "host_pending";
          if (!row[flag]) continue;
          try {
            await sendNotice(kind, audience, booking);
            await sql`update icc_leads set ${sql(flag)}=false where id=${id}`;
          } catch {
            console.warn("icc_notice_pending", id, audience);
          }
        }
        if (reminders && row.remind && !cancelled && !row.guest_pending &&
          row.slot.getTime() > Date.now() && row.slot.getTime() < Date.now() + 24 * 3600_000) {
          try {
            await sendNotice("reminder", "guest", booking);
            await sql`update icc_leads set remind=false where id=${id}`;
          } catch {
            console.warn("icc_reminder_pending", id);
          }
        }
      }
      if (row.crm_pending && crmEnabled() && !row.crm_review) {
        try {
          const task = await syncLead(row.lead, booking, row.task_id ?? undefined, cancelled);
          await sql`update icc_leads set task_id=${task},crm_pending=false where id=${id}`;
        } catch (error) {
          // ClickUp creates are not idempotent. Reconcile a lost response before retrying.
          if (!row.task_id && error instanceof ProviderError && error.uncertain) {
            await sql`update icc_leads set crm_review=true where id=${id}`;
          }
          console.warn("icc_clickup_pending", id);
        }
      }
    });
  } catch {
    console.warn("icc_delivery_pending", id);
  }
}

export async function sweep() {
  const sql = db();
  await sql`delete from icc_demo_codes where created_at < now() - interval '10 minutes'`;
  await sql`delete from icc_demo_limits where expires_at < now()`;
  await sql`delete from icc_demo_slots where booking is null and slot < now()`;
  // Never send stale join invitations after an outage.
  await sql`update icc_leads set guest_pending=false, host_pending=false, remind=false
    where state='confirmed' and slot <= now() and (guest_pending or host_pending or remind)`;
  const rows = await sql`select id from icc_leads
    where state in ('enquiry','confirmed','cancelled') and (
      guest_pending or host_pending or (crm_pending and not crm_review and ${crmEnabled()})
      or (remind and slot between now() and now()+interval '24 hours'))
    order by (slot > now()) desc nulls last, slot, updated_at limit 40`;
  const started = Date.now();
  for (const row of rows) {
    if (Date.now() - started > 95_000) break;
    await deliver(row.id, true);
  }
  const review = await sql`select id from icc_leads where crm_review or
    (state in ('creating','moving','cancelling') and updated_at < now()-interval '5 minutes')`;
  for (const row of review) console.warn("icc_manual_review", row.id);
}
