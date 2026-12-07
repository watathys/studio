-- CATCH-UP for your Supabase project: runs migrations 08, 09, 10, 11 and 13, which were never applied.
-- (12 is already applied. It is re-applied in part below because 11 resets the jobs type list.)
-- Paste the whole file into Supabase > SQL Editor > Run. It runs as one transaction: all or nothing.

-- ===== migration 08_voice =====
-- Voice step: which ElevenLabs voice a project uses, and a private bucket for the audio.

alter table public.projects
  add column voice_id text check (voice_id is null or char_length(voice_id) between 10 and 64);

-- Private bucket, files at <project_id>/<run_id>/<part>.wav. No storage policies on purpose:
-- only the service role (the voice step) writes it, and the web app hands out short-lived
-- signed URLs after checking project access with RLS.
insert into storage.buckets (id, name, public)
values ('voice', 'voice', false)
on conflict (id) do nothing;

-- ===== migration 09_plan =====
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

-- ===== migration 10_sound =====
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

-- ===== migration 11_render_pipeline =====
-- Render pipeline: a job queue the render workers can claim from, per-shot progress the page can
-- watch, a cache of finished shot clips, and web push subscriptions.

-- ------------------------------------------------------------------- jobs --
-- 'sound' is a pipeline step now. Workers lease a job (locked_by + heartbeat_at); `progress` is what the
-- page shows while it runs ({label, done, total}).
alter table public.jobs drop constraint jobs_type_check;
alter table public.jobs
  add constraint jobs_type_check
  check (type in ('script', 'voice', 'plan', 'sound', 'render', 'qa', 'notify', 'post'));

alter table public.jobs
  add column locked_by    text,
  add column heartbeat_at timestamptz,
  add column progress     jsonb;

-- Takes the next job a worker may run. SKIP LOCKED means two workers never take the same job and
-- never wait for each other. A job whose worker stopped answering (no heartbeat for p_stale_seconds)
-- goes back in the queue, or fails once it has been tried p_max_attempts times.
-- Order: stills (a plan is waiting on them), single shots, drafts and QA, then finals.
create function public.claim_job(
  p_worker        text,
  p_types         text[],
  p_style_kinds   text[] default array['2d', '3d'],
  p_stale_seconds integer default 180,
  p_max_attempts  integer default 3
)
returns setof public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.jobs;
begin
  update public.jobs
     set status      = case when attempts >= p_max_attempts then 'failed' else 'queued' end,
         result      = case when attempts >= p_max_attempts
                            then jsonb_build_object('error', 'The render worker stopped answering (gave up after ' || attempts || ' tries).')
                            else result end,
         finished_at = case when attempts >= p_max_attempts then now() else finished_at end,
         locked_by   = null
   where status = 'running'
     and type = any (p_types)
     and heartbeat_at < now() - make_interval(secs => p_stale_seconds);

  select * into j
    from public.jobs
   where status = 'queued'
     and type = any (p_types)
     and coalesce(payload ->> 'style_kind', '3d') = any (p_style_kinds)
   order by case payload ->> 'kind' when 'stills' then 0 when 'shot' then 1 when 'final' then 3 else 2 end,
            created_at
   for update skip locked
   limit 1;

  if not found then
    return;
  end if;

  update public.jobs
     set status       = 'running',
         attempts     = attempts + 1,
         locked_by    = p_worker,
         heartbeat_at = now(),
         started_at   = coalesce(started_at, now())
   where id = j.id
   returning * into j;

  return next j;
end;
$$;

revoke all on function public.claim_job(text, text[], text[], integer, integer) from public, anon, authenticated;
grant execute on function public.claim_job(text, text[], text[], integer, integer) to service_role;

-- ------------------------------------------------------------ render_shots --
-- One row per shot clip a render job makes. The page shows these as a contact sheet that fills in:
-- `thumb` is a tiny jpeg as a data URI, so no storage access is needed to see it.
create table public.render_shots (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  shot_id    text not null,
  position   integer not null check (position >= 0),
  status     text not null default 'queued' check (status in ('queued', 'rendering', 'done', 'cached', 'failed')),
  clip_key   text not null,
  thumb      text check (thumb is null or char_length(thumb) <= 40000),
  attempts   integer not null default 0 check (attempts >= 0),
  /** QA result for this clip: {flags: [...], rerenders: n} */
  qa         jsonb,
  error      text,
  updated_at timestamptz not null default now(),
  unique (job_id, shot_id)
);

create index render_shots_project_idx on public.render_shots (project_id, updated_at desc);

create trigger render_shots_set_updated_at
  before update on public.render_shots
  for each row execute function private.set_updated_at();

alter table public.render_shots enable row level security;
revoke all on public.render_shots from anon, authenticated;
grant select on public.render_shots to authenticated;

create policy "Members read render shots"
  on public.render_shots for select
  to authenticated
  using (private.can_access_project(project_id));

alter publication supabase_realtime add table public.render_shots;

-- -------------------------------------------------------------- shot_clips --
-- Finished shot clips, keyed by sha256(shot + neighbours it depends on + pack version + resolution).
-- Service role only. A body shot is rendered once and every hook variant reuses it.
create table public.shot_clips (
  key          text primary key check (key ~ '^[0-9a-f]{64}$'),
  path         text not null,
  frames       integer not null check (frames > 0),
  thumb        text check (thumb is null or char_length(thumb) <= 40000),
  bytes        bigint not null check (bytes > 0),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

alter table public.shot_clips enable row level security;
revoke all on public.shot_clips from anon, authenticated;

-- ------------------------------------------------------- push_subscriptions --
-- Browser web push subscriptions. Users can see their own; the app writes them with the service role.
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique check (char_length(endpoint) between 10 and 2000),
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select (id, profile_id, created_at, user_agent) on public.push_subscriptions to authenticated;

create policy "Users see their own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- ===== re-apply the jobs type list from migration 12 (11 overwrote it) =====
alter table public.jobs drop constraint jobs_type_check;
alter table public.jobs add constraint jobs_type_check check (type in ('script', 'voice', 'plan', 'sound', 'render', 'qa', 'notify', 'post', 'revise'));

-- ===== migration 13_what_changed =====
-- "Apply notes" saves a new shot list version and says what changed in it (shown next to the version on the review page).
-- Written only by the service role (the `revise` task); members read it with the rest of the row.

alter table public.shot_lists
  add column changes jsonb check (changes is null or jsonb_typeof(changes) = 'object');
