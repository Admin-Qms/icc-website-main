# Demo call booking

Visitors book from the form on `/contact`: their details, a free time, then a six-digit code sent to their email. The time is theirs only once they enter the code and Zoom creates the meeting. A code lasts ten minutes and allows five wrong attempts.

- **Times:** 30 minutes, weekdays 10:00 to 16:00 Toronto time, from 24 hours to 14 days ahead, without Ontario holidays. Visitors see their own time zone. The rules are in `lib/booking/rules.ts`.
- **Busy times:** a time is hidden when it is booked here, blocked by the host, or overlaps any meeting in the Zoom account. Other calendars are not checked.
- **Limits:** one email address can hold two upcoming calls. A call can be moved five times in ten minutes and about ten times in all; it can always be cancelled.
- **Changes:** the visitor's email holds a private link to `/book-demo/` to move or cancel the call. Keep it out of analytics, ClickUp and support logs.
- **Host link:** the button and calendar file in the team's email open the call with host controls through `/api/demo-host/`, with no Zoom sign-in. Do not forward that email; replies to it go to the team, not the visitor, because a reply would quote the link. If Zoom refuses, the link joins as a participant and logs `icc_host_link_unavailable`.
- **Host page:** `/book-demo/availability/` opens with the host key and blocks or reopens times for the next four weeks. Use Lock when done.
- **Fallback:** if booking is not set up, or Zoom or the database cannot be reached, the form sends a plain call request by email.

## Setup

1. **Zoom.** The internal Server-to-Server OAuth app "ICC Website Booking" needs these scopes: `meeting:read:list_meetings:admin`, `meeting:read:meeting:admin`, `meeting:write:meeting:admin`, `meeting:update:meeting:admin` and `meeting:delete:meeting:admin`. Calls open without the host signed in, up to 10 minutes early. Zoom's free plan ends calls after 40 minutes.
2. **Database.** Use a PostgreSQL database for this site only, never a product tenant's. Run [booking.sql](../scripts/booking.sql) once. Use a pooled TLS connection string.
3. **Vercel.** Add these to the [project's environment variables](https://vercel.com/your-qms/yourqms/settings/environment-variables) for Production, then redeploy. Never put them in source, a browser or chat.
4. **Resend.** Use the existing [setup](resend-contact-setup.md). Leave click tracking off on the sending domain, so private links stay private.
5. **Test.** Book as a visitor, then check both emails, the calendar file, the Zoom link, the ClickUp task, a move and a cancellation.

| Variable | Purpose |
| --- | --- |
| `ICC_DATABASE_URL` | Database connection string |
| `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET` | From the Zoom app's App Credentials page |
| `ZOOM_HOST_EMAIL` | Optional. The Zoom user who hosts calls; otherwise the user who owns the app |
| `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` | Existing email settings |
| `BOOKING_SECRET` | Signs private links and codes. At least 32 random characters. Changing it breaks links already sent |
| `BOOKING_ADMIN_KEY` | Opens the host page. At least 24 random characters |
| `CRON_SECRET` | Lets [Vercel's daily job](https://vercel.com/docs/cron-jobs/manage-cron-jobs) run. At least 24 random characters |
| `CLICKUP_API_TOKEN`, `CLICKUP_LIST_ID` | Optional. An account that can add tasks to [Website Leads](https://app.clickup.com/1800290000002175/v/l/li/1800290000026352), list `1800290000026352` |
| `CLICKUP_ASSIGNEE_ID` | Optional. Assigns new leads to one person |
| `CONTACT_TEAM_EMAIL` | Testing only. Receives the team's emails in place of the public contact address |
| `DEMO_BOOKING_PAUSED` | Set to `1` to stop new bookings. People can still view and cancel theirs |

## Delivery and recovery

- Contact form enquiries become ClickUp leads after the team's email succeeds. A booking creates its own lead; later changes update only its title, so sales notes stay.
- The daily job runs at 11:00 UTC. It retries emails and ClickUp updates that failed, sends that day's reminders and removes expired codes. It handles up to 40 records a run. Watch the logs for `icc_notice_pending`, `icc_delivery_pending`, `icc_reminder_pending`, `icc_clickup_pending` and `contact_crm_unavailable`.
- If Zoom's answer is lost, the time stays held. For `icc_zoom_review` or `icc_manual_review`, search Zoom for the booking ID, which is in the meeting's name, before correcting the record. A pending move holds both times. For an unclear ClickUp result, find the task, save its ID on the lead and clear `crm_review`; do not create a second one first.
- Bookings are not deleted automatically. Apply the site's retention policy to the database, email and ClickUp.

## Checks

`npm run test:booking` needs PostgreSQL's command-line tools (`initdb`, `pg_ctl`, `psql`). It starts a temporary database and stands in for Zoom, Resend and ClickUp. Never point it at live credentials.
