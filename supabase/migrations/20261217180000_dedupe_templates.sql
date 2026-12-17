-- Fix: default templates and checklists were seeded twice.
-- Removes the extra copies (keeps the oldest of each) and blocks it from happening again.
-- Safe to run more than once.

delete from public.templates t
using public.templates k
where t.owner_id = k.owner_id and t.name = k.name
  and (t.created_at, t.id) > (k.created_at, k.id);

delete from public.task_templates t
using public.task_templates k
where t.owner_id = k.owner_id and t.event_type = k.event_type and t.title = k.title
  and t.id > k.id;

create unique index if not exists templates_owner_name_key on public.templates (owner_id, name);
create unique index if not exists task_templates_owner_type_title_key on public.task_templates (owner_id, event_type, title);
