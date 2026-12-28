import { authorized, failure, payload, requireSetup, respond } from "../lib/booking/store.ts";
import { editBlocks, schedule } from "../lib/booking/schedule.ts";

const demoAvailability = {
  async fetch(request: Request): Promise<Response> {
    try {
      if (request.method === "GET") {
        requireSetup();
        const slots = (await schedule()).filter(t => t.state === "open").map(t => t.slot);
        // Shared for a few seconds so page views do not each call Zoom. A time taken in
        // between is caught when it is booked.
        return respond({ slots }, 200, "public, max-age=0, s-maxage=20");
      }
      if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);
      if (!authorized(request, process.env.BOOKING_ADMIN_KEY)) return respond({ error: "Invalid booking admin key." }, 401);
      const { action, slots } = await payload(request);
      if (action !== "list") await editBlocks(action, slots);
      return respond({ schedule: await schedule(true) });
    } catch (error) {
      return failure(error);
    }
  },
};

export default demoAvailability;
