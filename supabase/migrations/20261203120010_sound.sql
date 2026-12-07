-- Sound layer: the sound-effect library, the music beds, and a private bucket for the files.
-- Both tables are a shared catalog (not per user): signed-in users may read, only the service
-- role (the seed script, generateSfx, the mixer) writes. `id` is the slug Claude writes into a
-- ShotList (`sfx[].id`, `music.trackId`).

create table public.sfx_assets (
  id        text primary key check (id ~ '^[a-z][a-z0-9_-]*$' and char_length(id) <= 80),
  name      text not null check (char_length(name) between 1 and 200),
  tags      text[] not null,
  duration  numeric(8, 3) not null check (duration > 0),                         -- seconds
  license   text not null check (license in ('cc0', 'licensed', 'generated')),
  source    text not null check (char_length(source) between 1 and 500),
  path      text not null check (char_length(path) > 0)                          -- inside the `sound` bucket
);

create index sfx_assets_tags_idx on public.sfx_assets using gin (tags);
-- generateSfx looks a description up by name before it pays for a new sound.
create index sfx_assets_generated_name_idx on public.sfx_assets (name) where license = 'generated';

create table public.music_tracks (
  id        text primary key check (id ~ '^[a-z][a-z0-9_-]*$' and char_length(id) <= 80),
  mood      text not null check (char_length(mood) between 1 and 60),
  bpm       integer not null check (bpm between 40 and 240),
  loopable  boolean not null,
  path      text not null check (char_length(path) > 0)
);

create index music_tracks_mood_idx on public.music_tracks (mood);

alter table public.sfx_assets enable row level security;
alter table public.music_tracks enable row level security;

revoke all on public.sfx_assets, public.music_tracks from anon, authenticated;
grant select on public.sfx_assets, public.music_tracks to authenticated;

create policy "Signed-in users read the sound library"
  on public.sfx_assets for select to authenticated using (true);
create policy "Signed-in users read the music library"
  on public.music_tracks for select to authenticated using (true);

-- Files at sfx/<file> and music/<file>. No storage policies on purpose: service role only.
insert into storage.buckets (id, name, public)
values ('sound', 'sound', false)
on conflict (id) do nothing;
