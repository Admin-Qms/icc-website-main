# ISO Certification Consultants — Website

A fresh Next.js website built on a reusable **organization + knowledge** foundation.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. Edit `app/page.tsx` to begin.

## Structure

```
app/                     Next.js App Router (static export)
  blog/                  Blog index and article pages
components/              UI components (Markdown.tsx renders article bodies)
lib/site.ts              All site content: standards, industries, modules
lib/blog.ts              Reads content/blog at build time
content/blog/            Published articles, one Markdown file each
public/images/blog/      Article images, one folder per article
team/                    Content agents — see team/README.md
  pm.js                  CLI; `blog publish` is the one pipeline in use
  memory/keyword-queue.json   Topic list
  data/                  Approved outside links, current standard editions
docs/knowledge-base/     Reference notes; decisions.md has the current decisions
.github/workflows/       Builds the export to the deploy branch (cPanel backup; the live site is Vercel)
```

## Publishing an article

```bash
npm ci --prefix team
cp team/.env.example team/.env     # add GEMINI_API_KEY
node team/pm.js blog publish --dry-run
node team/pm.js blog publish
npm run dev                        # http://localhost:3000/blog
```

## Stack

Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS 3.

## Contact form email

The contact form posts to `/api/contact`, a Vercel function that sends enquiries
through Resend to the public inbox in `SITE.email`. The visitor's email is the
reply-to address. Set server-only `RESEND_API_KEY` and `CONTACT_FROM_EMAIL` in
Vercel and redeploy after verifying the sending domain. See
[Resend setup and DNS records](docs/resend-contact-setup.md).

For local development, copy `.env.example` to `.env.local`, configure the values,
and use `npm run dev`; the local server handles both contact and chat endpoints.
Run `npm run test:contact` for the contact API checks. Serving `out/` alone, such
as on the cPanel backup, does not provide these Vercel endpoints.

## Booking calls

"Book a call" on `/contact` takes the visitor's details, offers free times, emails a code
to confirm and creates the Zoom meeting. `/book-demo` opens a booked call from the private
link in the email, to reschedule or cancel it. `/book-demo/availability` lets the host
block times. The days, hours and notice are in `lib/booking/rules.ts`.

See [demo booking setup](docs/demo-booking.md) for the database, keys, Zoom permissions,
ClickUp list and daily reminders. Run `npm run test:booking` for the booking checks.

## Notes

- The site was rebuilt from scratch; `team/` holds the agents from the previous
  project. Only the daily blog pipeline is in use — the rest is switched off.
- Brand: **ISO Certification Consultants Inc.** — domain **isocertificationconsultants.ca** (Canada / USA).
- Placeholders to fill when wiring services: address, GA4 id, Leadfeeder id, Calendly, GitHub account.
