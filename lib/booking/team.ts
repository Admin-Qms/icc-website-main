import { SITE } from "../site.ts";

/** Who hears about enquiries and bookings. The override is for testing, so a trial does not reach the team. */
export function teamEmail() {
  return process.env.CONTACT_TEAM_EMAIL?.trim() || SITE.email;
}
