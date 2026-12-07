-- Plan step: a short note on every shot list version (what the self-review fixed),
-- and two private buckets: one for the stills the render worker makes (contact sheets),
-- one for the style packs' reference frames.

alter table public.shot_lists
  add column note text check (note is null or char_length(note) <= 1000);

-- Files at <project_id>/stills/v<version>/ (one jpg per shot, contact sheets, manifest.json).
-- Style reference frames sit in `style-references`; style_versions.reference_frames lists their paths.
-- No storage policies on purpose: only the service role (the plan task, the render worker) touches them.
insert into storage.buckets (id, name, public)
values ('renders', 'renders', false), ('style-references', 'style-references', false)
on conflict (id) do nothing;
