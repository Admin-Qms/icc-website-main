# ICC demo booking

The contact page links to `/book-demo/` when booking is enabled. Guests choose a 30-minute time in the next seven days. ICC offers weekdays from 10 am to 4 pm Toronto time, with two hours’ notice. A six-digit code expires after ten minutes or five wrong attempts. The guest gets a slot only when they confirm and Zoom creates the meeting.

## Before enabling production

1. In the [Zoom App Marketplace](https://marketplace.zoom.us/), create an internal [Server-to-Server OAuth app](https://developers.zoom.us/docs/internal-apps/create/) on the host's account. Give it the [meeting scopes](https://developers.zoom.us/docs/api/meetings/) `meeting:write:meeting:admin`, `meeting:update:meeting:admin` and `meeting:delete:meeting:admin`. Activate the app. Use the host’s Zoom sign-in email. Check that Zoom embeds passcodes in invitations and that the host can start the call from Zoom while signed in. ICC requests a waiting room and a unique scheduled meeting. Zoom Basic [generally ends calls after 40 minutes](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0067966).
2. Use a dedicated ICC PostgreSQL database, separate from any product tenant. [Vercel supports external PostgreSQL integrations](https://vercel.com/docs/postgres). Run [booking.sql](../scripts/booking.sql) once in its SQL editor. Use a TLS connection string, preferably pooled, and restrict the runtime role to the ICC tables.
3. Set the following values under [ICC project environment variables](https://vercel.com/your-qms/yourqms/settings/environment-variables). Keep credentials in server-only Secrets. Use separate credentials and data for local tests. Do not put credentials into browser code, source control or chat.
4. Use the existing [Resend setup](resend-contact-setup.md). Leave incoming mail and DNS unchanged. Disable email click tracking on the sending domain to protect private links.
5. Before launch, open `/book-demo/availability/` and use the host key to block holidays and outside appointments. The schedule covers four weeks. Use Lock when done. ICC does not see appointments made elsewhere. Blocked times are hidden from visitors. Booked times cannot be overwritten by host blocks.
6. After an authorized deployment, test with a controlled visitor and the actual Zoom host. Verify both inboxes, the calendar attachment, guest join link, a single ClickUp task and an update followed by cancellation. Test management links on the ICC domain. Those links always target the main site, including emails generated from previews.

| Variable | Purpose |
| --- | --- |
| `ICC_DATABASE_URL` | ICC database connection string |
| `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET` | App credentials. The server obtains a short-lived token for each change. |
| `ZOOM_HOST_EMAIL` | Authorized Zoom host within that account |
| `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` | Existing production mail settings |
| `CLICKUP_API_TOKEN`, `CLICKUP_LIST_ID` | Account with task creation and editing access to [Website Leads](https://app.clickup.com/1800290000002175/v/l/li/1800290000026352), list ID `1800290000026352` |
| `CLICKUP_ASSIGNEE_ID` | Optional numeric ID for automatic assignment |
| `BOOKING_SECRET` | Random signing secret for management links and verification codes. Rotation invalidates existing links. |
| `BOOKING_ADMIN_KEY` | Separate private key for the host availability page |
| `CRON_SECRET` | Separate private [Vercel cron credential](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) |
| `NEXT_PUBLIC_DEMO_BOOKING` | Set to `1` and redeploy to enable the contact-page link and new bookings. Set to `0` to pause while keeping existing booking lookups and cancellations available. |

Generate each of the three booking, admin and cron secrets independently with a password manager using at least 32 random bytes. Store the host key securely for Anthony.

## Delivery and recovery

- Resend sends the visitor and Anthony separate invitations with an .ics attachment. Calendar clients may require manual import. Only the guest gets a private link to manage the meeting. Keep it out of analytics, ClickUp and support logs.
- With the ClickUp settings in place, contact form submissions create a lead after the notification to Anthony succeeds. Identical contact retries use the Resend delivery ID to avoid duplicates. A booking creates a separate lead. Changes update the same booking task title and preserve sales notes. A contact database failure leaves Anthony's email as the fallback. Check `contact_crm_unavailable` and enter that lead manually if necessary.
- The daily job at 13:00 UTC calls `/api/demo-reminders/` with the cron credential. It retries pending notices and CRM updates, removes expired codes and sends a guest reminder for upcoming confirmed demos within 24 hours. A booking made after the daily run for that same day gets its confirmation only. The job processes at most 40 records per run. Monitor `icc_notice_pending`, `icc_delivery_pending`, `icc_reminder_pending` and `icc_clickup_pending`. For time-sensitive retries, run the authenticated job earlier.
- If a Zoom response is lost, ICC holds the affected times. For `icc_zoom_review` or `icc_manual_review`, search Zoom for the booking ID and check the stored lead and its reservations before correcting the state. A pending move holds both times. A definite refusal restores the previous state. Never release a held time without checking Zoom first. For an unclear ClickUp create result, find the existing task, save its ID against the lead and clear `crm_review` before retrying. Check the actual task before attempting any second create.
- Apply the site's retention policy to booking records, email, backups and ClickUp. No automatic deletion of confirmed or cancelled lead history is configured.

## Local verification

Run `npm run test:booking` and `npm run test:contact` with Node 22.18+ and local PostgreSQL command-line tools (`initdb`, `pg_ctl`, `psql`). Booking tests start an isolated database on a private Unix socket and simulate all three providers. The normal development server uses the configured real providers. Never point tests at live credentials or a live database.
