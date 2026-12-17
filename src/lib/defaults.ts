// Default checklists, written from the process steps in the role description.
// [title, offsetDays relative to event date, priority, optional tag]
type Row = [string, number, 'High' | 'Medium' | 'Low', string?]

const KGB_INSTORE: Row[] = [
  ['Collect nonprofit info: EIN, mailing address, check payable to', -42, 'High'],
  ['Coordinate approvals with regional marketing & philanthropy', -40, 'Medium', 'approval'],
  ['Enter event in Oracle', -38, 'High'],
  ['Generate & confirm giveback code and online validity dates', -38, 'High'],
  ['Add event to store calendar', -37, 'Medium'],
  ['Create marketing flyer (logo, details, giveback code)', -30, 'High', 'flyer'],
  ['Send flyer & promo info to the organization', -28, 'High', 'flyer'],
  ['Create RSVP page', -28, 'Medium', 'rsvp'],
  ['Confirm staffing', -14, 'High'],
  ['Confirm refreshments', -10, 'Medium'],
  ['Confirm raffle prizes', -10, 'Medium', 'raffle'],
  ['Confirm GWP', -10, 'Medium', 'gwp'],
  ['Confirm vendors', -10, 'Medium', 'vendor'],
  ['Prepare signage', -3, 'Medium'],
  ['Send team event memo', -2, 'High'],
  ['Execute event', 0, 'High'],
  ['Pull in-store & online sales after giveback period ends', 8, 'High'],
  ['Confirm final giveback amount', 9, 'High'],
  ['Send thank-you email + results to organization', 10, 'High'],
  ['Complete event reporting', 12, 'High'],
  ['Follow up about future partnership', 30, 'Low'],
]

const KGB_OFFSITE: Row[] = [
  ['Confirm date, location, hours & expected attendance', -45, 'High'],
  ['Confirm nonprofit info & giveback details', -42, 'High'],
  ['Coordinate approvals and staffing', -40, 'High', 'approval'],
  ['Enter event in Oracle & generate giveback code', -38, 'High'],
  ['Create marketing materials', -30, 'High', 'flyer'],
  ['Confirm logistics with organizer (parking, unloading, table size)', -21, 'High'],
  ['Decide merchandise assortment for the audience', -14, 'Medium'],
  ['Plan display (incl. Color Bar customization)', -14, 'Medium'],
  ['Select raffle prizes & promotional offerings', -10, 'Medium', 'raffle'],
  ['Prepare signage, displays, packaging & supplies', -5, 'Medium'],
  ['Coordinate inventory, payment equipment & transportation', -5, 'High'],
  ['Pack everything', -1, 'High'],
  ['Set up & execute event', 0, 'High'],
  ['Break down and return merchandise to store', 0, 'High'],
  ['Reconcile inventory & sales', 2, 'High'],
  ['Pull final in-person & online results', 8, 'High'],
  ['Send recap & thank-you to organization', 10, 'High'],
  ['Evaluate whether to participate again', 14, 'Low'],
]

const COLOR_BAR: Row[] = [
  ['Add party to calendar & complete event entry', -21, 'High'],
  ['Send host confirmation email', -20, 'High'],
  ['Coordinate special requests, refreshments & personal details', -10, 'Medium'],
  ['Confirm staffing & Color Bar availability', -7, 'High'],
  ['Send reminder & confirm final guest count', -3, 'High'],
  ['Prep Color Bar area & brief the team', 0, 'Medium'],
  ['Host the party', 0, 'High'],
  ['Record attendance, transactions & sales', 1, 'High'],
  ['Send thank-you email', 2, 'Medium'],
]

const PRIVATE: Row[] = [
  ['Develop event concept & experience', -30, 'Medium'],
  ['Decide promotions, gifting, raffles or discounts', -25, 'Medium'],
  ['Coordinate vendors', -21, 'Medium', 'vendor'],
  ['Create flyer or invitation', -21, 'High', 'flyer'],
  ['Create RSVP page', -21, 'Medium', 'rsvp'],
  ['Confirm staffing & store coverage', -14, 'High'],
  ['Plan refreshments, product assortment & displays', -10, 'Medium'],
  ['Prepare personalized gifts or packaging', -5, 'Medium', 'gwp'],
  ['Prepare signage', -3, 'Medium'],
  ['Send team event memo', -2, 'High'],
  ['Execute event', 0, 'High'],
  ['Record attendance, sales & expenses', 1, 'High'],
  ['Send thank-you email & evaluate future opportunities', 3, 'Medium'],
]

const POPUP: Row[] = [
  ['Evaluate audience, attendance & sales potential', -40, 'Medium'],
  ['Confirm date, location, hours & fees', -35, 'High'],
  ['Determine product assortment', -14, 'Medium'],
  ['Coordinate staffing, inventory & payment processing', -10, 'High'],
  ['Create marketing materials & signage', -14, 'Medium', 'flyer'],
  ['Plan display & promotional offerings', -10, 'Medium'],
  ['Prepare merchandise, supplies & packaging', -3, 'High'],
  ['Confirm setup, parking & transportation', -3, 'High'],
  ['Execute event', 0, 'High'],
  ['Return merchandise & reconcile inventory', 1, 'High'],
  ['Record sales, expenses & engagement', 2, 'High'],
  ['Follow up with partner', 5, 'Medium'],
  ['Evaluate whether to participate again', 14, 'Low'],
]

const COMMUNITY: Row[] = [
  ['Confirm concept, date, time & location', -45, 'High'],
  ['Agree on each partner\'s responsibilities', -40, 'High'],
  ['Confirm vendor costs & requirements', -35, 'Medium', 'vendor'],
  ['Coordinate approvals', -35, 'Medium', 'approval'],
  ['Create co-branded marketing materials', -28, 'High', 'flyer'],
  ['Create RSVP page', -28, 'Medium', 'rsvp'],
  ['Coordinate promotion with all partners', -21, 'High'],
  ['Check RSVPs & expected attendance', -7, 'Medium', 'rsvp'],
  ['Finalize refreshments, vendors, activities, GWP & raffles', -7, 'High'],
  ['Confirm staffing & store layout', -7, 'High'],
  ['Prepare signage & team instructions', -2, 'Medium'],
  ['Execute event', 0, 'High'],
  ['Record attendance, sales & expenses', 1, 'High'],
  ['Gather feedback & evaluate partnership', 5, 'Medium'],
  ['Discuss future collaborations', 21, 'Low'],
]

const SECOND_SUNDAY: Row[] = [
  ['Confirm partner organization for this month', -45, 'High'],
  ['Confirm hours & partner rep availability', -30, 'High'],
  ['Coordinate giveback details & generate code', -28, 'High'],
  ['Create & distribute marketing materials', -21, 'High', 'flyer'],
  ['Plan outdoor display, signage & supplies', -10, 'Medium'],
  ['Confirm staffing & check weather', -3, 'High'],
  ['Set up & execute activation', 0, 'High'],
  ['Record sales & giveback results', 8, 'High'],
  ['Send recap to partner', 10, 'Medium'],
  ['Start planning next month\'s Second Sunday', 10, 'Medium'],
]

const CORPORATE: Row[] = [
  ['Review corporate memo & instructions', -21, 'High'],
  ['List all requirements & deadlines', -21, 'High'],
  ['Review promo details & eligible products', -18, 'Medium'],
  ['Coordinate customer outreach & invitations', -14, 'High'],
  ['Track RSVPs & confirmations', -5, 'Medium'],
  ['Prepare promotional materials & barcodes', -5, 'High'],
  ['Coordinate staffing & store prep', -5, 'High'],
  ['Create simplified team memo & brief the team', -2, 'High'],
  ['Execute event', 0, 'High'],
  ['Record sales & required metrics', 2, 'High'],
  ['Complete required reporting', 5, 'High'],
]

export const DEFAULT_TASK_TEMPLATES: Record<string, Row[]> = {
  'KGB In-Store': KGB_INSTORE,
  'KGB Off-Site': KGB_OFFSITE,
  'Color Bar Party': COLOR_BAR,
  'Private Shopping': PRIVATE,
  'Off-Site Pop-Up': POPUP,
  'Community Partnership': COMMUNITY,
  'Second Sunday': SECOND_SUNDAY,
  Corporate: CORPORATE,
}

export const DEFAULT_EMAIL_TEMPLATES: { name: string; category: string; subject: string; body: string }[] = [
  {
    name: 'Giveback outreach',
    category: 'Outreach',
    subject: 'Partnering on a giveback shopping event',
    body: `Hi {{contact_name}},

My name is {{my_name}} and I plan events and community partnerships for our store on King Street. I'd love to partner with {{organization}} on a giveback shopping event, where {{giveback_pct}}% of qualifying purchases made in support of your organization are donated back to you.

Events are usually two hours in store, and we also provide an online giveback code so supporters who can't attend can still shop.

Would you have 15 minutes this week or next to talk through dates?

Thank you,
{{my_name}}`,
  },
  {
    name: 'Color Bar party outreach',
    category: 'Outreach',
    subject: 'Host a Color Bar party with us',
    body: `Hi {{contact_name}},

Thank you for your interest in a Color Bar party! It's a complimentary hosted experience: your group designs and customizes their own jewelry with a personal stylist, enjoys sips and sweets, and gets 15% off eligible jewelry.

They're perfect for birthdays, bridal parties, bachelorettes, sorority events, corporate outings or a fun girls' night. What occasion and date did you have in mind, and about how many guests?

Best,
{{my_name}}`,
  },
  {
    name: 'Raffle winner',
    category: 'Outreach',
    subject: 'You won a Color Bar party!',
    body: `Hi {{contact_name}},

Congratulations, you won our in-store raffle! Your prize is a hosted Color Bar party for you and your friends, with personal styling, sips and sweets, and 15% off eligible jewelry for your guests.

Reply with a few dates that work for you and roughly how many guests you'd like to bring, and I'll get it on the calendar.

Best,
{{my_name}}`,
  },
  {
    name: 'Follow-up',
    category: 'Follow-up',
    subject: 'Following up',
    body: `Hi {{contact_name}},

Just following up on my last note. I'd still love to find a date that works for {{organization}}. Would any time in the next few weeks work for a quick call?

Thank you,
{{my_name}}`,
  },
  {
    name: 'Event confirmation',
    category: 'Confirmation',
    subject: 'Confirmed: {{event_title}} on {{event_date}}',
    body: `Hi {{contact_name}},

We're all set for {{event_title}} on {{event_date}} from {{event_time}}{{venue_line}}.

Giveback code: {{giveback_code}} (valid online {{giveback_valid}})
Giveback: {{giveback_pct}}% of qualifying purchases

I'll send over the flyer shortly. Please share it with your supporters!

Best,
{{my_name}}`,
  },
  {
    name: 'Event reminder',
    category: 'Reminder',
    subject: 'Reminder: {{event_title}} is coming up',
    body: `Hi {{contact_name}},

Looking forward to {{event_title}} on {{event_date}} at {{event_time}}! Could you confirm your final guest count ({{est_guests}} so far) and let me know about any special requests?

See you soon,
{{my_name}}`,
  },
  {
    name: 'Donation ready',
    category: 'Donation',
    subject: 'Your donation is ready',
    body: `Hi {{contact_name}},

Your in-kind donation request has been approved and the item is ready. Please let me know when you'd like to pick it up from the store, or confirm a shipping address.

Wishing you a wonderful fundraiser,
{{my_name}}`,
  },
  {
    name: 'Thank you + results',
    category: 'Thank you',
    subject: 'Thank you for partnering with us!',
    body: `Hi {{contact_name}},

Thank you so much for partnering with us on {{event_title}}! Together we raised {{total_sales}} in qualifying sales, which means a giveback of {{giveback_amount}} to {{organization}}.

We'd love to do this again. Let me know if you'd like to look at dates for next season.

With gratitude,
{{my_name}}`,
  },
  {
    name: 'Event recap',
    category: 'Recap',
    subject: 'Recap: {{event_title}}',
    body: `{{event_title}} ({{event_date}})
Type: {{event_types}}
Partner: {{organization}}

Attendance: {{actual_attendance}} (RSVPs {{rsvp_count}})
Sales: {{total_sales}} vs goal {{sales_goal}} ({{goal_attainment}})
Transactions: {{transactions}} · SPT {{spt}} · UPT {{upt}}
Giveback: {{giveback_amount}}

What worked: {{went_well}}
What didn't: {{didnt_work}}
Next time: {{do_differently}}`,
  },
  {
    name: 'Meeting prep',
    category: 'Notes',
    subject: 'Prep: call with {{organization}}',
    body: `Who: {{contact_name}}, {{organization}}
Goal of the call:
Event ideas:
Dates to offer:
Questions to ask:
Next steps:`,
  },
]
