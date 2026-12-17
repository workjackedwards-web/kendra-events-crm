export type ID = string

export interface Organization {
  id: ID
  name: string
  org_type: string | null
  contact_name: string | null
  contact_title: string | null
  email: string | null
  phone: string | null
  website: string | null
  social: string | null
  how_found: string | null
  potential_event_types: string[]
  ein: string | null
  mailing_address: string | null
  check_payable_to: string | null
  relationship_status: string
  response_status: string | null
  initial_outreach_date: string | null
  last_contacted: string | null
  next_follow_up: string | null
  future_opportunities: string | null
  notes: string | null
  created_at: string
}

export interface Lead {
  id: ID
  name: string
  organization_id: ID | null
  event_types: string[]
  contact_name: string | null
  email: string | null
  phone: string | null
  source: string | null
  batch: string | null
  occasion: string | null
  birthday: string | null
  desired_date: string | null
  guest_estimate: number | null
  status: string
  initial_contact_date: string | null
  last_contacted: string | null
  next_follow_up: string | null
  meeting_date: string | null
  event_id: ID | null
  notes: string | null
  created_at: string
}

export interface EventRec {
  id: ID
  title: string
  event_types: string[]
  status: string
  organization_id: ID | null
  lead_id: ID | null
  series_id: ID | null
  start_at: string | null
  end_at: string | null
  location_kind: string
  after_hours: boolean
  is_private: boolean
  venue_name: string | null
  venue_address: string | null
  host_name: string | null
  host_email: string | null
  host_phone: string | null
  day_of_contact: string | null
  occasion: string | null
  theme: string | null
  purpose: string | null
  description: string | null
  giveback_code: string | null
  giveback_pct: number | null
  giveback_valid_from: string | null
  giveback_valid_to: string | null
  donation_check_status: string | null
  check_sent_date: string | null
  sales_goal: number | null
  expected_attendance: number | null
  rsvp_count: number | null
  actual_attendance: number | null
  est_guests: number | null
  instore_sales: number | null
  online_sales: number | null
  transactions: number | null
  units: number | null
  visitors: number | null
  expenses: number | null
  fees: number | null
  setup_time: string | null
  breakdown_time: string | null
  parking_notes: string | null
  table_size: string | null
  indoor_outdoor: string | null
  weather_notes: string | null
  transportation: string | null
  payment_equipment: string | null
  merchandise_notes: string | null
  staffing: string | null
  assigned_stylist: string | null
  refreshments: string | null
  raffle_prizes: string | null
  promotions: string | null
  gifting: string | null
  vendors: string | null
  special_requests: string | null
  rsvp_link: string | null
  corporate_memo: string | null
  promo_start: string | null
  promo_end: string | null
  reporting_requirements: string | null
  went_well: string | null
  didnt_work: string | null
  do_differently: string | null
  customer_feedback: string | null
  worth_repeating: string | null
  rating: number | null
  new_partnership: boolean
  booked_on: string | null
  notes: string | null
  created_at: string
}

export interface Task {
  id: ID
  event_id: ID | null
  title: string
  due_date: string | null
  offset_days: number | null
  priority: string
  assignee: string | null
  done: boolean
  done_at: string | null
  notes: string | null
  links: string | null
  sort: number
}

export interface TaskTemplate {
  id: ID
  event_type: string
  title: string
  offset_days: number
  priority: string
  tag: string | null
  sort: number
}

export interface Donation {
  id: ID
  organization_id: ID | null
  org_name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  submittable_no: string | null
  submitted_date: string | null
  fundraiser_name: string | null
  fundraiser_date: string | null
  ein: string | null
  status: string
  approval_status: string | null
  deadline: string | null
  jewelry: string | null
  sku: string | null
  retail_value: number | null
  delivery: string | null
  notified_date: string | null
  fulfilled_date: string | null
  future_partner: boolean
  notes: string | null
  created_at: string
}

export interface Interaction {
  id: ID
  organization_id: ID | null
  lead_id: ID | null
  event_id: ID | null
  kind: string
  occurred_on: string
  summary: string
  created_at: string
}

export interface CalendarItem {
  id: ID
  kind: string
  title: string
  start_date: string
  end_date: string | null
  start_time: string | null
  notes: string | null
}

export interface Goal {
  id: ID
  month: string
  metric: string
  target: number
}

export interface DocumentRec {
  id: ID
  event_id: ID | null
  organization_id: ID | null
  title: string
  kind: string
  url: string | null
  storage_path: string | null
  created_at: string
}

export interface Template {
  id: ID
  name: string
  category: string
  subject: string | null
  body: string
}

export interface EventSeries {
  id: ID
  title: string
  event_types: string[]
  rule: 'monthly_nth_weekday' | 'monthly_day' | 'yearly'
  nth: number | null
  weekday: number | null
  start_time: string | null
  end_time: string | null
  notes: string | null
}

export interface EventPartner {
  id: ID
  event_id: ID
  organization_id: ID
  role: string | null
  responsibilities: string | null
  cost: number | null
}
