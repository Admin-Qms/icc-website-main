import { sweep } from "../lib/booking/delivery.ts";
import { authorized, failure, respond } from "../lib/booking/store.ts";

const demoReminders = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET") return respond({ error: "Method not allowed." }, 405);
    if (!authorized(request, process.env.CRON_SECRET)) return respond({ error: "Unauthorized." }, 401);
    try {
      await sweep();
      return respond({ ok: true });
    } catch (error) {
      return failure(error);
    }
  },
};

export default demoReminders;
