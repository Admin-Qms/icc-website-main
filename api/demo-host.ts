import { meetingStartUrl } from "../lib/booking/providers.ts";
import { db, equal, hostToken, requireSetup, type Entry } from "../lib/booking/store.ts";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };

function message(text: string, status: number) {
  return new Response(text, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
}

// The team email's private link. Zoom's own host links expire after two hours, so ask for a new one each time.
const demoHost = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET") return message("Method not allowed.", 405);
    try {
      requireSetup(false);
      const token = new URL(request.url).searchParams.get("t") ?? "";
      const id = token.split(".")[0];
      if (!equal(token, hostToken(id))) return message("This link is not valid.", 404);
      const [entry] = await db()<Entry[]>`select * from icc_leads where id=${id}`;
      if (!entry?.meeting_id || !entry.join_url) return message("This call was not found.", 404);
      if (entry.state === "cancelled") return message("This call was cancelled.", 410);
      if (entry.slot.getTime() < Date.now() - 24 * 3600_000) return message("This call is over.", 410);
      let location = entry.join_url;
      try {
        location = await meetingStartUrl(entry.meeting_id);
      } catch {
        // Joining without host controls is better than missing the call.
        console.warn("icc_host_link_unavailable", id);
      }
      return new Response(null, { status: 302, headers: { ...headers, Location: location } });
    } catch {
      console.warn("icc_booking_unavailable");
      return message("The call cannot be opened right now. Please try again in a minute.", 503);
    }
  },
};

export default demoHost;
