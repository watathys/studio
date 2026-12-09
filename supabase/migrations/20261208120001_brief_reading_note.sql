-- What reading a repository kept out, shown to the founder beside the brief: the paths of files we never opened
-- because their names say they hold secrets (.env, *.p8, id_rsa...), how many key-shaped strings were removed from
-- the text we did read, and whether the README was only a starter template. Paths and counts only, never contents.
alter table public.brand_briefs
  add column reading_note jsonb not null default '{}'::jsonb check (jsonb_typeof(reading_note) = 'object');
