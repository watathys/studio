-- "Save for later" on a video idea: not approved, not rejected, kept in a list of its own under the ideas.
alter table public.brand_items drop constraint if exists brand_items_status_check;
alter table public.brand_items
  add constraint brand_items_status_check
  check (status in ('idea', 'saved', 'skipped', 'scripting', 'in_review', 'approved', 'draft_ready', 'rendering', 'finished', 'scheduled', 'posted', 'failed'));
