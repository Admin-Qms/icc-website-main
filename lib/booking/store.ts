import postgres from "postgres";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Lead } from "./providers.ts";

export type Entry = {
  id: string;
  lead: Lead;
  state: "enquiry" | "creating" | "confirmed" | "moving" | "cancelling" | "cancelled";
  slot: Date;
  meeting_id: string;
  join_url: string;
  version: number;
  updated_at: Date;
  task_id: string | null;
  crm_review: boolean;
  crm_pending: boolean;
  host_pending: boolean;
  guest_pending: boolean;
  remind: boolean;
};

/**
 * Neon's address asks for channel binding, which this client passes on as a server setting
 * and the server refuses. Checking the server's certificate gives the same protection.
 */
export function connectionString(value: string) {
  const [address, query = ""] = value.split("?");
  const options = new URLSearchParams(query);
  options.delete("channel_binding");
  if (options.get("sslmode") === "require") options.set("sslmode", "verify-full");
  return options.size ? `${address}?${options}` : address;
}

let pool: postgres.Sql | undefined;
export function db() {
  if (!process.env.ICC_DATABASE_URL) throw new Error("ICC database unavailable");
  return pool ??= postgres(connectionString(process.env.ICC_DATABASE_URL), { prepare: false, max: 3, idle_timeout: 10, connect_timeout: 5 });
}

export class BookingError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function respond(data: unknown, status = 200, cache = "private, no-store") {
  return Response.json(data, { status, headers: { "Cache-Control": cache } });
}

export function failure(error: unknown) {
  if (error instanceof BookingError) return respond({ error: error.message, code: error.code }, error.status);
  console.warn("icc_booking_unavailable");
  return respond({ error: "Booking is temporarily unavailable. Please contact ICC for help." }, 503);
}

export function requireSetup(acceptNew = true) {
  if ((acceptNew && process.env.DEMO_BOOKING_PAUSED === "1") || !process.env.ICC_DATABASE_URL ||
    (process.env.BOOKING_SECRET?.length ?? 0) < 32 ||
    !process.env.ZOOM_ACCOUNT_ID || !process.env.ZOOM_CLIENT_ID || !process.env.ZOOM_CLIENT_SECRET ||
    !process.env.RESEND_API_KEY || !process.env.CONTACT_FROM_EMAIL) {
    throw new BookingError(503, "Online booking is unavailable. Please use the contact form.");
  }
}

export function sign(value: string) {
  return createHmac("sha256", process.env.BOOKING_SECRET!).update(value).digest("base64url");
}

export function managementToken(id: string) {
  return id + "." + sign("manage:" + id);
}

/** Opens the call as host. Only ever put this in the team's copy. */
export function hostToken(id: string) {
  return id + "." + sign("host:" + id);
}

export function equal(a: string, b: string) {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function authorized(req: Request, secret: string | undefined) {
  return !!secret && secret.length >= 24 && equal(req.headers.get("authorization") || "", "Bearer " + secret);
}

export async function payload(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) throw new BookingError(403, "Invalid origin.");
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new BookingError(415, "Send JSON.");
  }
  const reader = req.body?.getReader();
  if (!reader) throw new BookingError(400, "Missing request.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((size += value.length) > 24_000) {
      await reader.cancel();
      throw new BookingError(413, "Request too large.");
    }
    chunks.push(value);
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new BookingError(400, "Invalid JSON.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new BookingError(400, "Invalid request.");
  return data as Record<string, unknown>;
}

// Shared across Vercel instances. Only a keyed hash of the address is stored.
export async function limit(key: string, max: number) {
  const [result] = await db()`
    insert into icc_demo_limits as l values (${sign("limit:" + key)}, 1, now() + interval '10 minutes')
    on conflict (bucket) do update set
      hits = case when l.expires_at < now() then 1 else l.hits + 1 end,
      expires_at = case when l.expires_at < now() then excluded.expires_at else l.expires_at end
    returning hits`;
  if (result.hits > max) throw new BookingError(429, "Too many attempts. Please try again in 10 minutes.");
}
