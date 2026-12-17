-- Events & Partnerships tracker: initial schema
-- Run this once in the Supabase SQL editor (or `supabase db push`).
-- Every table is private to the signed-in user via row level security.

create extension if not exists pgcrypto;

-- Partner database: organizations, businesses, nonprofits, vendors, groups
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  org_type text,                       -- nonprofit, business, school, sorority, vendor, community group, bridal...
  contact_name text,
  contact_title text,
  email text,
  phone text,
  website text,
  social text,
  how_found text,
  potential_event_types text[] not null default '{}',
  ein text,
  mailing_address text,
  check_payable_to text,
  relationship_status text not null default 'Prospect', -- Prospect, Active partner, Past partner, Do not pursue
  response_status text,                -- Not contacted, Awaiting response, Responded, Not interested
  initial_outreach_date date,
  last_contacted date,
  next_follow_up date,
  future_opportunities text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Outreach & leads (KGB prospects, Color Bar leads, raffle winners, inquiries)
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,                  -- person or org name for the lead
  organization_id uuid references public.organizations on delete set null,
  event_types text[] not null default '{}',
  contact_name text,
  email text,
  phone text,
  source text,                         -- In-store raffle, QR code, referral, inquiry, outreach...
  batch text,                          -- e.g. "Dec raffle winners"
  occasion text,
  birthday text,
  desired_date date,
  guest_estimate int,
  status text not null default 'New',  -- New, Contacted, Awaiting response, Follow-up needed, In discussion, Booked, Not interested, Lost
  initial_contact_date date,
  last_contacted date,
  next_follow_up date,
  meeting_date timestamptz,
  event_id uuid,                       -- set when converted into an event
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Recurring series (Second Sunday, annual partnerships)
create table public.event_series (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  event_types text[] not null default '{}',
  rule text not null,                  -- monthly_nth_weekday | monthly_day | yearly
  nth int,                             -- 1..5 for nth weekday
  weekday int,                         -- 0=Sun..6=Sat
  start_time time,
  end_time time,
  notes text,
  created_at timestamptz not null default now()
);

-- Master event record
create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  event_types text[] not null default '{}',   -- multiple classifications
  status text not null default 'Idea',
  organization_id uuid references public.organizations on delete set null,
  lead_id uuid references public.leads on delete set null,
  series_id uuid references public.event_series on delete set null,
  start_at timestamptz,
  end_at timestamptz,
  location_kind text not null default 'In-store', -- In-store, Off-site
  after_hours boolean not null default false,
  is_private boolean not null default false,
  venue_name text,
  venue_address text,
  -- host / contact
  host_name text,
  host_email text,
  host_phone text,
  day_of_contact text,
  occasion text,
  theme text,
  purpose text,
  description text,
  -- giveback
  giveback_code text,
  giveback_pct numeric(5,2),
  giveback_valid_from date,
  giveback_valid_to date,
  donation_check_status text,          -- Not started, Requested, Sent, Received
  check_sent_date date,
  -- goals & results
  sales_goal numeric(12,2),
  expected_attendance int,
  rsvp_count int,
  actual_attendance int,
  est_guests int,
  instore_sales numeric(12,2),
  online_sales numeric(12,2),
  transactions int,
  units int,
  visitors int,                        -- for conversion, when measurable
  expenses numeric(12,2),
  fees numeric(12,2),
  -- logistics
  setup_time text,
  breakdown_time text,
  parking_notes text,
  table_size text,
  indoor_outdoor text,
  weather_notes text,
  transportation text,
  payment_equipment text,
  merchandise_notes text,
  staffing text,
  assigned_stylist text,
  refreshments text,
  raffle_prizes text,
  promotions text,
  gifting text,
  vendors text,
  special_requests text,
  rsvp_link text,
  -- corporate
  corporate_memo text,
  promo_start date,
  promo_end date,
  reporting_requirements text,
  -- evaluation
  went_well text,
  didnt_work text,
  do_differently text,
  customer_feedback text,
  worth_repeating text,                -- Yes, Maybe, No
  rating int check (rating between 1 and 5),
  new_partnership boolean not null default false,
  booked_on date,                      -- date the event was confirmed (for monthly booking goals)
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.leads
  add constraint leads_event_fk foreign key (event_id) references public.events on delete set null;

-- Additional partners on an event (co-hosts, vendors, community partners)
create table public.event_partners (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  event_id uuid not null references public.events on delete cascade,
  organization_id uuid not null references public.organizations on delete cascade,
  role text,                           -- co-host, vendor, nonprofit, sponsor
  responsibilities text,
  cost numeric(12,2),
  unique (event_id, organization_id)
);

-- Tasks (event-linked or standalone)
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  event_id uuid references public.events on delete cascade,
  title text not null,
  due_date date,
  offset_days int,                     -- days relative to event date; null = fixed date
  priority text not null default 'Medium', -- High, Medium, Low
  assignee text,
  done boolean not null default false,
  done_at timestamptz,
  notes text,
  links text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Customizable checklist templates per event type
create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  event_type text not null,
  title text not null,
  offset_days int not null default 0,
  priority text not null default 'Medium',
  tag text,                            -- optional component: raffle, vendor, flyer, rsvp, giveback, offsite
  sort int not null default 0
);

-- In-kind donation requests
create table public.donations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  organization_id uuid references public.organizations on delete set null,
  org_name text not null,
  contact_name text,
  email text,
  phone text,
  submittable_no text,
  submitted_date date,
  fundraiser_name text,
  fundraiser_date date,
  ein text,
  status text not null default 'New',  -- New, Reviewing, Approved, Declined, Ready, Fulfilled
  approval_status text,                -- Not needed, Pending, Approved, Denied
  deadline date,
  jewelry text,
  sku text,
  retail_value numeric(12,2),
  delivery text,                       -- Pickup, Shipping
  notified_date date,
  fulfilled_date date,
  future_partner boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Communication history
create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  organization_id uuid references public.organizations on delete cascade,
  lead_id uuid references public.leads on delete cascade,
  event_id uuid references public.events on delete cascade,
  kind text not null default 'Email',  -- Email, Call, Meeting, Text, In person, Note
  occurred_on date not null default current_date,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Calendar items that are not events: meetings, store promotions, deadlines, unavailable days
create table public.calendar_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'Meeting', -- Meeting, Store promotion, Deadline, Unavailable, Office day
  title text not null,
  start_date date not null,
  end_date date,
  start_time time,
  notes text,
  created_at timestamptz not null default now()
);

-- Editable monthly goals
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  month date not null,                 -- first day of month
  metric text not null,                -- color_bar_booked, color_bar_completed, events_booked, events_completed, event_sales, giveback, outreach
  target numeric(12,2) not null,
  unique (owner_id, month, metric)
);

-- Documents & links (Canva flyers, RSVP pages, logos, photos, receipts, memos)
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  event_id uuid references public.events on delete cascade,
  organization_id uuid references public.organizations on delete cascade,
  title text not null,
  kind text not null default 'Link',
  url text,
  storage_path text,
  created_at timestamptz not null default now()
);

-- Reusable email / memo templates with {{placeholders}}
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  category text not null default 'Email',
  subject text,
  body text not null default '',
  created_at timestamptz not null default now()
);

-- Indexes
create index on public.events (owner_id, start_at);
create index on public.events (organization_id);
create index on public.tasks (owner_id, due_date) where not done;
create index on public.tasks (event_id);
create index on public.leads (owner_id, next_follow_up);
create index on public.organizations (owner_id, next_follow_up);
create index on public.interactions (organization_id);
create index on public.interactions (lead_id);
create index on public.interactions (event_id);
create index on public.donations (owner_id, status);
create index on public.documents (event_id);

-- updated_at triggers
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_org before update on public.organizations for each row execute function public.touch_updated_at();
create trigger t_lead before update on public.leads for each row execute function public.touch_updated_at();
create trigger t_event before update on public.events for each row execute function public.touch_updated_at();
create trigger t_don before update on public.donations for each row execute function public.touch_updated_at();

-- When an event date moves, shift open date-relative tasks
create or replace function public.shift_event_tasks() returns trigger language plpgsql as $$
begin
  if new.start_at is distinct from old.start_at and new.start_at is not null then
    update public.tasks
       set due_date = greatest((new.start_at at time zone 'America/New_York')::date + offset_days,
                               (now() at time zone 'America/New_York')::date)
     where event_id = new.id and not done and offset_days is not null;
  end if;
  return new;
end $$;
create trigger t_event_shift after update of start_at on public.events
  for each row execute function public.shift_event_tasks();

-- Row level security: each user sees only their own rows
do $$
declare t text;
begin
  foreach t in array array['organizations','leads','event_series','events','event_partners','tasks',
    'task_templates','donations','interactions','calendar_items','goals','documents','templates']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Private storage bucket for uploaded files; files live under <user id>/...
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
  on conflict (id) do nothing;
create policy "own files read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files write" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Explicit API grants (newer Supabase projects may not auto-expose new tables)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
