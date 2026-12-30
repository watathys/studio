-- "Make a spec ad" as something a video can be for: big words and the real product, cut to music, without a voice.
alter table public.brand_items drop constraint if exists brand_items_purpose_check;
alter table public.brand_items
  add constraint brand_items_purpose_check
  check (purpose in ('new_customers', 'views', 'ad', 'spec_ad', 'launch', 'how_it_works', 'whats_new'));
