import { SITE } from "../site.ts";
import { BOOKING, formatFull, type BusyMeeting } from "./rules.ts";
import { teamEmail } from "./team.ts";

export type Lead = {
  name: string;
  email: string;
  company: string;
  phone: string;
  message: string;
  request: string;
  standard: string;
  timeZone?: string;
};

export type Booking = Lead & {
  id: string;
  token: string;
  slot: string;
  joinUrl: string;
  version: number;
  updatedAt?: string;
};

export class ProviderError extends Error {
  readonly uncertain: boolean;

  constructor(message: string, uncertain = false) {
    super(message);
    this.uncertain = uncertain;
  }
}

function required(key: string) {
  const value = process.env[key]?.trim();
  if (!value) throw new ProviderError(`Missing ${key}`);
  return value;
}

// A lost response may still mean a successful write. A failed token exchange
// cannot have created a meeting. Never propagate a response body or credential.
async function request(service: string, url: string, options: RequestInit): Promise<Record<string, unknown>> {
  const writing = service !== "Zoom OAuth" && options.method !== "GET";
  let response: Response;
  try {
    response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(6000) });
  } catch {
    throw new ProviderError(`${service} connection failed`, writing);
  }
  if (!response.ok) {
    if (options.method === "DELETE" && response.status === 404) {
      const error = await response.json().catch(() => null);
      if (error?.code === 3001) return {};
    }
    throw new ProviderError(`${service} HTTP ${response.status}`, writing && (response.status >= 500 || response.status === 408));
  }
  if (response.status === 204) return {};
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== "object") throw new ProviderError(`Invalid ${service} response`, writing);
  return data as Record<string, unknown>;
}

async function zoomToken() {
  const auth = Buffer.from(`${required("ZOOM_CLIENT_ID")}:${required("ZOOM_CLIENT_SECRET")}`).toString("base64");
  const token = await request("Zoom OAuth", "https://zoom.us/oauth/token", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: new URLSearchParams({ grant_type: "account_credentials", account_id: required("ZOOM_ACCOUNT_ID") }),
  });
  if (typeof token.access_token !== "string" || !token.access_token) throw new ProviderError("Invalid Zoom token");
  return token.access_token;
}

async function zoom(path: string, method: string, body?: object, token?: string) {
  return request("Zoom", `https://api.zoom.us/v2/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token ?? await zoomToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Without a named host, calls are held by the Zoom user who owns the app.
function host() {
  return encodeURIComponent(process.env.ZOOM_HOST_EMAIL?.trim() || "me");
}

/** Every upcoming meeting that has a set time. Throws rather than return a partial list. */
export async function upcomingMeetings(): Promise<(BusyMeeting & { id: string })[]> {
  const token = await zoomToken();
  const found: (BusyMeeting & { id: string })[] = [];
  let next = "";
  for (let page = 0; page < 10; page++) {
    const query = new URLSearchParams({ type: "upcoming", page_size: "300", ...(next ? { next_page_token: next } : {}) });
    const data = await zoom(`users/${host()}/meetings?${query}`, "GET", undefined, token);
    if (!Array.isArray(data.meetings)) throw new ProviderError("Invalid Zoom list");
    for (const meeting of data.meetings) {
      const start = Date.parse(meeting.start_time);
      // Recurring meetings without a fixed time have no start and block nothing.
      if (Number.isNaN(start)) continue;
      found.push({ id: String(meeting.id), start, end: start + (Number(meeting.duration) || 60) * 60_000 });
    }
    next = typeof data.next_page_token === "string" ? data.next_page_token : "";
    if (!next) return found;
  }
  throw new ProviderError("Zoom list too long");
}

function timing(slot: string) {
  return { start_time: new Date(slot).toISOString().replace(".000Z", "Z"), duration: BOOKING.minutes };
}

export async function createMeeting(id: string, slot: string) {
  const data = await zoom(`users/${host()}/meetings`, "POST", {
    ...timing(slot),
    topic: `Demo call with ${SITE.name} (${id})`,
    type: 2,
    default_password: true,
    // Nobody has to be signed in to the host account for the call to start.
    settings: { use_pmi: false, waiting_room: false, join_before_host: true, jbh_time: 10 },
  });
  const meetingId = String(data.id);
  const joinUrl = data.join_url;
  if (!/^\d+$/.test(meetingId) || typeof joinUrl !== "string" ||
      !/^https:\/\/(?:[a-z0-9-]+\.)*zoom\.(?:us|com)\/j\/\d+(?:\?[^\s]*)?$/i.test(joinUrl)) {
    throw new ProviderError("Incomplete Zoom meeting", true);
  }
  return { meetingId, joinUrl };
}

export async function moveMeeting(meetingId: string, slot: string) {
  await zoom(`meetings/${encodeURIComponent(meetingId)}`, "PATCH", timing(slot));
}

export async function cancelMeeting(meetingId: string) {
  await zoom(`meetings/${encodeURIComponent(meetingId)}`, "DELETE");
}

async function send(key: string, payload: object) {
  const result = await request("Resend", "https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${required("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: required("CONTACT_FROM_EMAIL"), ...payload }),
  });
  if (typeof result.id !== "string" || !result.id) throw new ProviderError("Missing Resend ID", true);
}

export async function sendCode(email: string, code: string, challenge: string) {
  await send(`demo/code/${challenge}`, {
    to: [email],
    subject: "Your code to book a demo call",
    text: `Enter ${code} on the booking page to confirm your demo call with ${SITE.name}. This code expires in 10 minutes. If you didn't ask for a call, ignore this email.`,
  });
}

function calendar(booking: Booking, cancelled: boolean) {
  const date = (value: number) => new Date(value).toISOString().replace(/[-:]/g, "").replace(".000Z", "Z");
  const start = Date.parse(booking.slot);
  // Use the same UID on changes and a stable timestamp for Resend retries.
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ICC//Platform demo//EN", "BEGIN:VEVENT",
    `UID:${booking.id}@${SITE.domain}`, `SEQUENCE:${booking.version}`,
    `DTSTAMP:${date(Date.parse(booking.updatedAt || booking.slot))}`,
    `DTSTART:${date(start)}`, `DTEND:${date(start + BOOKING.minutes * 60_000)}`,
    `SUMMARY:Demo call with ${SITE.name}`, `STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`,
    ...(cancelled ? [] : [`LOCATION:${booking.joinUrl.replace(/[\\;,]/g, "\\$&")}`, `URL:${booking.joinUrl}`]),
    "END:VEVENT", "END:VCALENDAR", "",
  ];
  // All fields here are ASCII. Fold each long line to the iCalendar 75-octet limit.
  const content = lines.map(line => line.replace(/(.{74})(?=.)/g, "$1\r\n ")).join("\r\n");
  return { filename: "icc-demo.ics", content: Buffer.from(content).toString("base64") };
}

function html(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const subjects = {
  confirmed: "Demo call booked",
  moved: "Demo call moved",
  cancelled: "Demo call cancelled",
  reminder: "Reminder of your demo call",
};

export async function sendNotice(kind: keyof typeof subjects, audience: "guest" | "host", booking: Booking) {
  const guest = audience === "guest";
  const cancelled = kind === "cancelled";
  const teamTime = formatFull(booking.slot, BOOKING.timeZone);
  const guestTime = formatFull(booking.slot, booking.timeZone || BOOKING.timeZone);
  const subject = `${subjects[kind]}: ${guest ? guestTime : teamTime}`;
  // The guest's copy repeats nothing they typed.
  const details = (guest ? [SITE.name, cancelled ? "" : `${BOOKING.minutes} minutes on Zoom`] : [
    guestTime === teamTime ? "" : `Visitor's time: ${guestTime}`,
    `Name: ${booking.name}`, `Company: ${booking.company}`, `Email: ${booking.email}`,
    `Phone: ${booking.phone || "Not provided"}`, `Standard: ${booking.standard || "Not selected"}`,
    booking.message ? `\n${booking.message}` : "",
  ]).filter(Boolean).join("\n");
  const manage = `${SITE.url}/book-demo/#manage=${encodeURIComponent(booking.token)}`;
  const links = cancelled ? [] : [
    ["Join Zoom meeting", booking.joinUrl],
    ...(guest ? [["Reschedule or cancel", manage]] : []),
  ];
  await send(`demo/${booking.id}/${booking.version}/${kind}/${audience}`, {
    to: [guest ? booking.email : teamEmail()],
    reply_to: guest ? teamEmail() : booking.email,
    subject,
    text: [subject, details, ...links.map(([label, href]) => `${label}: ${href}`)].join("\n\n"),
    html: `<h2>${html(subject)}</h2><p>${html(details).replaceAll("\n", "<br>")}</p>` +
      links.map(([label, href]) => `<p><a href="${html(href)}">${label}</a></p>`).join(""),
    attachments: kind === "reminder" ? [] : [calendar(booking, cancelled)],
  });
}

export async function syncLead(lead: Lead, booking?: Booking, taskId?: string, cancelled = false) {
  const list = required("CLICKUP_LIST_ID");
  const assignee = process.env.CLICKUP_ASSIGNEE_ID?.trim();
  if (!/^\d+$/.test(list) || (assignee && (!/^\d+$/.test(assignee) || !Number.isSafeInteger(Number(assignee))))) {
    throw new ProviderError("Invalid ClickUp configuration");
  }
  const topic = booking ? `${cancelled ? "Cancelled demo" : "Demo"} · ${formatFull(booking.slot, BOOKING.timeZone)}` : `Website ${lead.request}`;
  const name = `${topic} · ${lead.company} · ${lead.name}`.slice(0, 250);
  const description = [
    `Contact: ${lead.name}`, `Company: ${lead.company}`, `Email: ${lead.email}`, `Phone: ${lead.phone || "Not provided"}`,
    `Standard: ${lead.standard || "Not specified"}`, `Request: ${lead.request}`,
    booking ? `ICC booking ID: ${booking.id}` : "", "", lead.message,
  ].join("\n");
  const path = taskId ? `task/${encodeURIComponent(taskId)}` : `list/${list}/task`;
  // Later changes only update the title, preserving sales notes, assignees and status.
  const result = await request("ClickUp", `https://api.clickup.com/api/v2/${path}`, {
    method: taskId ? "PUT" : "POST",
    headers: { Authorization: required("CLICKUP_API_TOKEN"), "Content-Type": "application/json" },
    body: JSON.stringify(taskId ? { name } : { name, description, assignees: assignee ? [Number(assignee)] : undefined }),
  });
  if (typeof result.id !== "string" || !result.id) throw new ProviderError("Missing ClickUp task ID", true);
  return result.id;
}
