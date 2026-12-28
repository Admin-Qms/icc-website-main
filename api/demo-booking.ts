import { book, challenge, manage } from "../lib/booking/commands.ts";
import { failure, payload, requireSetup, respond } from "../lib/booking/store.ts";

const demoBooking = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);
    try {
      const data = await payload(request);
      // Pausing new bookings must leave existing guests able to cancel.
      requireSetup(data.action !== "view" && data.action !== "cancel");
      switch (data.action) {
        case "code": {
          const ip = request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-forwarded-for") || "unknown";
          return respond(await challenge(data, ip.split(",")[0].trim()));
        }
        case "book":
          return respond(await book(data));
        case "view":
        case "move":
        case "cancel":
          return respond(await manage(data));
        default:
          return respond({ error: "Invalid booking action." }, 400);
      }
    } catch (error) {
      return failure(error);
    }
  },
};

export default demoBooking;
