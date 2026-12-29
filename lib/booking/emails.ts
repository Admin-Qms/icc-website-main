import { ADDRESS_LINE, SITE } from "../site.ts";
import { BOOKING, formatFull, formatTime } from "./rules.ts";
import type { Booking } from "./providers.ts";

// Every booking email, as plain text and as HTML. Mail apps ignore stylesheets and
// modern layout, so the HTML uses tables with inline styles.

export type NoticeKind = "confirmed" | "moved" | "cancelled" | "reminder";
type Email = { subject: string; text: string; html: string };

const NAVY = "#162b4d", TEAL = "#155e75", TEXT = "#475569", LINE = "#e2e8f0", GOLD = "#b45309";
const FONT = "font-family:'DM Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const paragraph = (value: string) => `<p style="margin:0 0 20px;${FONT}font-size:16px;line-height:25px;color:${TEXT};">${value}</p>`;
const link = (label: string, href: string) => `<a href="${escape(href)}" style="color:${TEAL};font-weight:600;text-decoration:underline;">${label}</a>`;

function button(label: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td bgcolor="${GOLD}" style="border-radius:8px;"><a href="${escape(href)}" style="display:inline-block;padding:14px 28px;${FONT}font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">${label}</a></td></tr></table>`;
}

/** The call's date and time, the first thing to read. */
function when(slot: string, timeZone: string, cancelled: boolean) {
  const [date, rest] = formatFull(slot, timeZone).split(" at ");
  const zone = rest.replace(/^\S+ [AP]M /, "");
  const end = new Date(Date.parse(slot) + BOOKING.minutes * 60_000).toISOString();
  const strike = cancelled ? "text-decoration:line-through;" : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td bgcolor="#f1f6f8" style="padding:18px 20px;border-radius:8px;${FONT}">
<div style="font-size:18px;line-height:26px;font-weight:700;color:${NAVY};${strike}">${escape(date)}</div>
<div style="font-size:16px;line-height:24px;color:${NAVY};${strike}">${escape(`${formatTime(slot, timeZone)} to ${formatTime(end, timeZone)} ${zone}`)}</div>
</td></tr></table>`;
}

/** Label and value rows. The caller escapes the values. */
function rows(items: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-top:1px solid ${LINE};">${items.map(([label, value]) => `<tr>
<td width="110" valign="top" style="padding:11px 12px 11px 0;border-bottom:1px solid ${LINE};${FONT}font-size:14px;line-height:21px;color:#64748b;">${label}</td>
<td valign="top" style="padding:11px 0;border-bottom:1px solid ${LINE};${FONT}font-size:15px;line-height:21px;color:${NAVY};word-break:break-word;">${value}</td></tr>`).join("")}</table>`;
}

/** The shared frame. `preview` is the line an inbox shows beside the subject. */
function page(title: string, preview: string, body: string, footer: string) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escape(title)}</title></head>
<body style="margin:0;padding:0;background:#f5f7fa;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(preview)}${"&#8199;&#847; ".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f7fa"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td><img src="${SITE.url}${SITE.logoMark}" width="36" height="36" alt="" style="display:block;border:0;"></td>
<td style="padding-left:10px;${FONT}font-size:15px;line-height:20px;font-weight:700;color:${NAVY};">${escape(SITE.name)}</td></tr></table></td></tr>
<tr><td bgcolor="#ffffff" style="padding:32px 28px 12px;border:1px solid ${LINE};border-radius:12px;">
<h1 style="margin:0 0 14px;${FONT}font-size:24px;line-height:31px;font-weight:700;color:${NAVY};">${escape(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 4px 0;${FONT}font-size:13px;line-height:20px;color:#64748b;">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

const SIGNATURE = `${escape(SITE.legalName)}<br>${escape(ADDRESS_LINE)}<br><a href="${SITE.url}" style="color:#64748b;">${SITE.domain}</a>`;

export function codeEmail(code: string): Email {
  return {
    subject: `${code} is your code to book a demo call`,
    text: `Enter ${code} on the booking page to confirm your demo call with ${SITE.name}. This code expires in 10 minutes. If you didn't ask for a call, ignore this email.`,
    html: page("Confirm your demo call", "Enter this code on the booking page. It works for 10 minutes.", [
      paragraph("Enter this code on the booking page to confirm your time."),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td align="center" bgcolor="#f1f6f8" style="padding:20px 12px;border-radius:8px;${FONT}font-size:34px;line-height:40px;font-weight:700;letter-spacing:8px;color:${NAVY};">${code}</td></tr></table>`,
      paragraph("It works for 10 minutes. Your time is not held until you enter it."),
    ].join("\n"), `If you did not ask for a call, you can ignore this email.<br><br>${SIGNATURE}`),
  };
}

const WORDS: Record<NoticeKind, { subject: string; title: string; guest: string; host: string }> = {
  confirmed: {
    subject: "Demo call booked", title: "Your demo call is booked",
    guest: "We will show you the platform on your own standard and answer your questions.",
    host: "New demo call booked",
  },
  moved: {
    subject: "Demo call moved", title: "Your demo call has moved",
    guest: "Here is your new time. The Zoom link has not changed.",
    host: "Demo call moved by the visitor",
  },
  cancelled: {
    subject: "Demo call cancelled", title: "Your demo call is cancelled",
    guest: "This call will no longer take place. You are welcome to book another time.",
    host: "Demo call cancelled by the visitor",
  },
  reminder: {
    subject: "Reminder of your demo call", title: "Your demo call is coming up",
    guest: "We look forward to speaking with you.",
    host: "Demo call coming up",
  },
};

export function noticeEmail(kind: NoticeKind, audience: "guest" | "host", booking: Booking): Email {
  const guest = audience === "guest";
  const cancelled = kind === "cancelled";
  const words = WORDS[kind];
  const guestZone = booking.timeZone || BOOKING.timeZone;
  const teamTime = formatFull(booking.slot, BOOKING.timeZone);
  const guestTime = formatFull(booking.slot, guestZone);
  const subject = `${words.subject}: ${guest ? guestTime : teamTime}`;
  const manage = `${SITE.url}/book-demo/#manage=${encodeURIComponent(booking.token)}`;

  // The guest's copy repeats nothing they typed.
  if (guest) {
    return {
      subject,
      text: [
        subject,
        [SITE.name, cancelled ? "" : `${BOOKING.minutes} minutes on Zoom`].filter(Boolean).join("\n"),
        ...(cancelled ? [`Book another call: ${SITE.url}/contact/`] : [`Join Zoom meeting: ${booking.joinUrl}`, `Reschedule or cancel: ${manage}`]),
      ].join("\n\n"),
      html: page(words.title, guestTime, [
        paragraph(words.guest),
        when(booking.slot, guestZone, cancelled),
        ...(cancelled ? [button("Book another call", `${SITE.url}/contact/`)] : [
          button("Join the Zoom call", booking.joinUrl),
          paragraph(`${kind === "reminder" ? "" : "Open the attached invite to add the call to your calendar. "}Need a different time? ${link("Reschedule or cancel", manage)}.`),
          `<p style="margin:0 0 20px;${FONT}font-size:13px;line-height:20px;color:#64748b;">If the button does not work, open this link:<br><a href="${escape(booking.joinUrl)}" style="color:${TEAL};word-break:break-all;">${escape(booking.joinUrl)}</a></p>`,
        ]),
      ].join("\n"), `${cancelled ? "" : "Please do not forward this email: its link can change your booking. "}Questions? Just reply.<br><br>${SIGNATURE}`),
    };
  }

  const visitor = [
    ["Name", booking.name], ["Company", booking.company], ["Email", booking.email],
    ["Phone", booking.phone || "Not provided"], ["Standard", booking.standard || "Not selected"],
  ] as [string, string][];
  return {
    subject,
    text: [
      subject,
      [guestTime === teamTime ? "" : `Visitor's time: ${guestTime}`, ...visitor.map(([label, value]) => `${label}: ${value}`),
        booking.message ? `\n${booking.message}` : ""].filter(Boolean).join("\n"),
      ...(cancelled ? [] : [`Join Zoom meeting as host: ${booking.hostUrl}`]),
    ].join("\n\n"),
    html: page(words.host, `${booking.name}, ${booking.company}`, [
      when(booking.slot, BOOKING.timeZone, cancelled),
      ...(cancelled ? [] : [button("Join the Zoom call", booking.hostUrl)]),
      rows([
        ...(guestTime === teamTime ? [] : [["Their time", escape(guestTime)] as [string, string]]),
        ...visitor.map(([label, value]) => [label, label === "Email" ? link(escape(value), `mailto:${value}`) : escape(value)] as [string, string]),
        ...(booking.message ? [["Message", escape(booking.message).replaceAll("\n", "<br>")] as [string, string]] : []),
      ]),
    ].join("\n"), cancelled
      ? "Reply to this email to write to the visitor."
      : "The Zoom button opens the call with host controls, so please do not forward this email. To write to the visitor, click their email address above instead of replying."),
  };
}
