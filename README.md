# Events & Partnerships

A personal CRM for planning and tracking store events, community partnerships, Color Bar parties and in-kind donations. Works on a laptop and on a phone (add it to the home screen and it behaves like an app).

Built with React + Vite + Tailwind, with [Supabase](https://supabase.com) for the database, login and file storage. Deploys to [Vercel](https://vercel.com) for free.

> Personal tool. Not affiliated with or endorsed by any retailer.

## What's in it

The **event record** is the center: outreach, partners, tasks, calendar, documents and results all point at it, so nothing is entered twice.

| Area | What it does |
| --- | --- |
| Dashboard | Overdue and today's tasks, upcoming events, follow-ups due, open donation requests, events still to finalize, completed events needing a recap, monthly goal progress, sales/giveback this month, events booked for the next 3 months |
| Events | Multiple types per event (e.g. Off-Site Pop-Up **and** KGB), 15 statuses, type-specific fields (giveback code/validity, off-site logistics, Color Bar details, corporate promo dates), search and filters by partner, month, type, status, CSV export |
| Auto checklists | Picking event types generates a checklist with due dates relative to the event date. Optional parts (flyer, RSVP, raffle, vendors, GWP, approvals) can be switched off per event. Moving the event date moves every open task with it |
| Results | In-store + online sales, transactions, units, RSVPs, attendance, expenses. Calculates total sales, goal attainment, giveback, SPT, UPT, attendance rate, conversion and net |
| "Fully completed" guard | An event can't be marked fully completed while it still has open tasks |
| Duplicate | Copies an event (details, partners, checklist) to a new date with results cleared |
| Outreach & leads | Leads separate from booked events, batches (e.g. "Dec raffle winners") with a status breakdown, bulk paste, bulk "emailed today, follow up in 3 days", one-click convert to an event with everything carried over |
| Partners | Contact info, EIN/check details, communication log, every past event with results, files and logos. Flags partners whose follow-up is due or who haven't been contacted in 90+ days |
| Calendar | Month view of events (confirmed vs tentative), task deadlines, meetings, store promotions, unavailable days and office days; banner for recurring dates without a partner |
| Week plan | Day-by-day view plus a ranked "priorities for your office days" list |
| Recurring events | Monthly series (e.g. Second Sunday = 2nd Sunday each month) generate placeholder events with checklists 12 months ahead |
| Donations | In-kind requests with Submittable #, deadline, item, SKU, retail value, approval, pickup/shipping, fulfillment, "future giveback partner" flag |
| Results page | Month / quarter / year: booked, completed, by type, by partner, sales vs goal, giveback, nonprofits supported, donations, SPT/UPT, attendance, new vs returning partners, outreach response and conversion rates, lessons learned. CSV export and print |
| Templates | Email/recap/memo templates with `{{fields}}` filled from the event, partner or lead. Copy or open in the email app |
| Team memo | Printable one-page memo built from the event page |
| Goals | Editable monthly targets (Color Bar defaults to 14); a target carries forward until changed |
| Backup | Download everything as JSON and restore it; CSV export on every list |

## Setup (about 15 minutes)

### 1. Supabase

1. Create a free project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**, paste the contents of [`supabase/migrations/20261217000000_init.sql`](supabase/migrations/20261217000000_init.sql) and click **Run**.
3. **Authentication → Users → Add user → Create new user**: enter her email and a password, tick *Auto confirm user*.
4. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up" so nobody else can create an account.
5. **Project Settings → API**: copy the **Project URL** and the **anon / publishable key**.

### 2. Vercel

1. [vercel.com/new](https://vercel.com/new) → import this GitHub repo (framework preset: Vite).
2. Add environment variables:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon / publishable key
3. Deploy. Then in Supabase **Authentication → URL Configuration**, set **Site URL** to the Vercel URL (needed for password-reset emails).

### 3. Phone

Open the Vercel URL in Safari → Share → **Add to Home Screen**.

## Local development

```bash
cp .env.example .env.local   # fill in the two values
npm install
npm run dev
```

With Docker you can run Supabase locally instead: `npx supabase start`, then use the printed API URL and anon key (set `VITE_ALLOW_SIGNUP=true` to create a test user from the login page).

## Notes

- Every table has row-level security: each signed-in user only ever sees their own rows.
- Free Supabase projects pause after a week with no activity and don't include downloadable backups, so use **Settings → Backup** now and then.
- Sales numbers, giveback codes and donation statuses are entered by hand; nothing here connects to point-of-sale, reporting or donation-portal systems.
- Dates are handled in the browser's time zone; the automatic task-date shift in the database uses `America/New_York`.
