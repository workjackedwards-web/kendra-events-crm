# Events & Partnerships

A personal CRM for planning and tracking store events, community partnerships, Color Bar parties and in-kind donations. Works on a laptop and on a phone (add it to the home screen and it behaves like an app).

Built with React + Vite + Tailwind, with [Supabase](https://supabase.com) for the database, login and file storage. Hosted free on GitHub Pages: every push to `main` rebuilds the site automatically.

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
| Excel import | "Import Excel" on Events, Leads, Partners, Donations and Tasks: upload any .xlsx or .csv, match your columns, preview, import. Past events come in as history; upcoming ones get checklists. Ready-made workbook with one tab per list and a column guide: [docs/import-templates.xlsx](docs/import-templates.xlsx) |
| Calendar feed | Private link she subscribes to once in Outlook, iPhone or Google; events (tentative ones marked), meetings, promotions and optionally tasks stay in sync one-way |
| Phone notifications | 8 AM summary on days something is due: events today, overdue/due tasks, follow-ups, donation deadlines, month-end backup |
| Backup | Download everything as JSON and restore it; CSV export on every list |

## Setup (about 10 minutes, all clicking)

The site address will be **https://workjackedwards-web.github.io/kendra-events-crm/**

### 1. Supabase (database + login)

1. Open the project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. **SQL Editor → New query**: paste the whole contents of [`supabase/migrations/20261217000000_init.sql`](supabase/migrations/20261217000000_init.sql) and click **Run**. You should see "Success. No rows returned". Then do the same with every later file in [`supabase/migrations/`](supabase/migrations/), oldest first.
3. **Authentication → Users → Add user → Create new user**: her email and a password, tick **Auto confirm user**.
4. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
5. **Authentication → URL Configuration**: set **Site URL** to the site address above (needed for "forgot password" emails).

### 2. GitHub Pages (the website)

1. GitHub Pages on a **private** repo needs a paid GitHub plan. On a free account, first go to **Settings → General → Danger Zone → Change visibility → Public**. That's safe: the code holds no secrets, and nobody can read her data without her login.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Actions** tab → "Deploy to GitHub Pages" → **Run workflow** (or just push any change). When it turns green, the site is live.

The Supabase URL and publishable key are set in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Both are public by design; the database only shows data to the signed-in owner (row-level security).

### 3. Phone

Open the site in Safari → Share → **Add to Home Screen**.

## Calendar feed and notifications (one-time, about 10 minutes)

Two small server functions power these: `calendar` (a private .ics link she subscribes to in Outlook, iPhone or Google) and `push` (an 8 AM summary on days something is due). GitHub deploys them to Supabase for you.

1. **Supabase → SQL Editor → New query**: paste all of `supabase/migrations/20261218000000_calendar_push.sql` and click **Run**. It is safe to run twice.
2. **Supabase → your avatar (top right) → Account preferences → Access Tokens → Generate new token.** Name it `github-functions` and copy it. It can manage your Supabase projects, so put it only in the next step and nowhere else.
3. **GitHub → this repo → Settings → Secrets and variables → Actions → New repository secret.** Name: `SUPABASE_ACCESS_TOKEN`. Value: the token. Save.
4. **GitHub → Actions → "Deploy Supabase functions" → Run workflow.** It should go green in about a minute. After this, any change to `supabase/functions` deploys itself.
5. **On her phone**: open the site in Safari → Share → **Add to Home Screen** → open it from the Home Screen and sign in → **Settings → Notifications & calendar** → **Turn on notifications** → Allow → **Send a test**. Then **Create my calendar link → Add to iPhone / Mac Calendar**.

Notes: notifications are per device (turn them on on the laptop too if wanted). The calendar link is private but not password-protected: "Make a new link" kills the old one. Outlook and Google refresh subscribed calendars every few hours; iPhone can be set to 15 minutes. The daily job runs at 12:00 and 13:00 UTC and only sends at 8 AM Charleston time, so it survives daylight saving.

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
