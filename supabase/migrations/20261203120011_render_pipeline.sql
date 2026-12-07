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
