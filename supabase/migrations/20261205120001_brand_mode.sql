-- Brand mode for founders: connect a repo or a website, a Brand Brief the founder approves, a 30-day calendar, weekly
-- batches of projects, an approval queue, scheduled posting and a monthly report.
--
-- Who writes what: members READ everything here (RLS). Nobody writes through the REST API: every change is made by
-- server code with the service role, after it has checked the caller can see the brand. So there are no insert, update
-- or delete grants for browsers on any table in this file.

-- ------------------------------------------------------ github_installations --
-- A GitHub App installation (read-only) a workspace may read repositories through. The installation's access tokens are
-- made on demand from the app's private key and never stored.
create table public.github_installations (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  installation_id bigint not null check (installation_id > 0),
  account_login   text not null check (char_length(account_login) between 1 and 100),
  account_type    text not null check (account_type in ('User', 'Organization')),
  created_by      uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (workspace_id, installation_id)
);

-- ------------------------------------------------------------------- brands --
create table public.brands (
  id                     uuid primary key default gen_random_uuid(),
  workspace_id           uuid not null references public.workspaces (id) on delete cascade,
  created_by             uuid not null references public.profiles (id) on delete cascade,
  name                   text not null check (char_length(name) between 1 and 80),
  source_kind            text not null check (source_kind in ('github', 'website')),
  source_url             text not null check (char_length(source_url) <= 500),
  github_installation_id uuid references public.github_installations (id) on delete set null,
  github_repo            text check (github_repo is null or github_repo ~ '^[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$' and github_repo !~ '/\.{1,2}$'),
  style_version_id       uuid references public.style_versions (id) on delete set null,
  voice_id               text,
  posts_per_week         integer not null default 3 check (posts_per_week between 1 and 7),
  post_time              text not null default '18:00' check (post_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  timezone               text not null default 'UTC' check (char_length(timezone) <= 64),
  auto_post              boolean not null default false,
  post_trial             boolean not null default true,
  hold_flagged           boolean not null default true,
  social_account_id      uuid references public.social_accounts (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (source_kind <> 'github' or (github_installation_id is not null and github_repo is not null))
);

create index brands_workspace_idx on public.brands (workspace_id);

create trigger brands_set_updated_at
  before update on public.brands
  for each row execute function private.set_updated_at();

create function private.can_access_brand(b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.brands br
    join public.workspace_members m on m.workspace_id = br.workspace_id
    where br.id = b and m.profile_id = (select auth.uid())
  );
$$;

-- ------------------------------------------------------------- brand_briefs --
-- One version per generation or edit-after-approval. `body` is validated against BrandBriefSchema by the app.
-- An approved brief never changes: editing it makes the next version.
create table public.brand_briefs (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands (id) on delete cascade,
  version     integer not null check (version >= 1),
  body        jsonb not null check (jsonb_typeof(body) = 'object'),
  -- What the brief was written from: [{kind, url, title, chars}]. The text itself is not kept.
  sources     jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  status      text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (brand_id, version),
  check ((status = 'approved') = (approved_at is not null))
);

create trigger brand_briefs_set_updated_at
  before update on public.brand_briefs
  for each row execute function private.set_updated_at();

-- An approved brief is frozen, whoever asks (the service role included): only a new version can change what was approved.
create function private.freeze_approved_brief()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved' and (new.body is distinct from old.body or new.status <> 'approved' or new.version <> old.version) then
    raise exception 'an approved brief cannot be changed; make a new version';
  end if;
  return new;
end;
$$;

create trigger brand_briefs_freeze
  before update on public.brand_briefs
  for each row execute function private.freeze_approved_brief();

-- ------------------------------------------------------------- brand_items --
-- One slot of the calendar, and everything that happens to it until it is posted.
create table public.brand_items (
  id               uuid primary key default gen_random_uuid(),
  brand_id         uuid not null references public.brands (id) on delete cascade,
  brief_id         uuid not null references public.brand_briefs (id) on delete restrict,
  slot             integer not null check (slot >= 0),
  scheduled_for    timestamptz not null,
  kind             text not null check (kind in ('history_story', 'howto', 'explainer', 'build_in_public')),
  pillar           integer not null check (pillar between 0 and 2),
  title            text not null check (char_length(title) between 1 and 200),
  idea             text not null check (char_length(idea) between 1 and 1500),
  hook_draft       jsonb not null,
  length_s         integer not null default 40 check (length_s between 30 and 60),
  founder_note     text not null default '' check (char_length(founder_note) <= 2000),
  status           text not null default 'idea'
    check (status in ('idea', 'skipped', 'in_review', 'approved', 'rendering', 'needs_attention', 'scheduled', 'posting', 'posted', 'failed')),
  project_id       uuid references public.projects (id) on delete set null,
  chosen_hook      text check (chosen_hook in ('A', 'B', 'C', 'D', 'E')),
  hook_spoken      text,
  hook_formula     text,
  caption          text not null default '' check (char_length(caption) <= 2200),
  final_render_id  uuid references public.renders (id) on delete set null,
  final_started_at timestamptz,
  post_id          uuid references public.posts (id) on delete set null,
  publish_token    text,
  attempts         integer not null default 0 check (attempts >= 0),
  note             text check (note is null or char_length(note) <= 1000),
  posted_at        timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index brand_items_brand_idx on public.brand_items (brand_id, scheduled_for);
create index brand_items_work_idx on public.brand_items (status, scheduled_for)
  where status in ('approved', 'rendering', 'scheduled', 'posting');
create unique index brand_items_project_idx on public.brand_items (project_id) where project_id is not null;

create trigger brand_items_set_updated_at
  before update on public.brand_items
  for each row execute function private.set_updated_at();

-- -------------------------------------------------------------- brand_jobs --
-- The long steps (read the sources, write the calendar, make a week, write a report) run in Trigger.dev tasks;
-- this row is what the page watches.
create table public.brand_jobs (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands (id) on delete cascade,
  kind        text not null check (kind in ('brief', 'calendar', 'week', 'report')),
  status      text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  payload     jsonb not null default '{}'::jsonb,
  result      jsonb,
  error       text check (error is null or char_length(error) <= 2000),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz
);

create index brand_jobs_brand_idx on public.brand_jobs (brand_id, created_at desc);
-- One of each kind at a time per brand: a double click cannot make two calendars or two weeks of projects.
create unique index brand_jobs_one_active_idx on public.brand_jobs (brand_id, kind) where status in ('queued', 'running');

-- ----------------------------------------------------------- brand_reports --
create table public.brand_reports (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands (id) on delete cascade,
  -- First day of the month the report covers (UTC).
  period     date not null check (extract(day from period) = 1),
  stats      jsonb not null,
  narrative  jsonb,
  created_at timestamptz not null default now(),
  unique (brand_id, period)
);

-- ----------------------------------------------------- social_account_daily --
-- Followers, once a day, so the report can say how many were gained.
create table public.social_account_daily (
  social_account_id uuid not null references public.social_accounts (id) on delete cascade,
  date              date not null,
  followers         bigint not null check (followers >= 0),
  primary key (social_account_id, date)
);

-- ----------------------------------------------------------- posting steps --
-- Takes a video for posting in one atomic step: it is `scheduled`, or it is `posting` but has been quiet since
-- p_stale_before (the run that held it died). Counts the attempt. Returns nothing when someone else has it, so two
-- schedulers can never both post the same video.
create function public.claim_brand_post(p_item uuid, p_stale_before timestamptz)
returns setof public.brand_items
language sql
security definer
set search_path = ''
as $$
  update public.brand_items
     set status = 'posting', attempts = attempts + 1
   where id = p_item
     and (status = 'scheduled' or (status = 'posting' and updated_at < p_stale_before))
  returning *;
$$;

-- Writes down a post that is on the platform: the post row, the item as posted, the project as posted. One step, and
-- safe to run again (an item that already has its post returns it).
create function public.record_brand_post(
  p_item        uuid,
  p_render      uuid,
  p_account     uuid,
  p_external_id text,
  p_is_trial    boolean,
  p_posted_at   timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  it public.brand_items;
  post uuid;
begin
  select * into it from public.brand_items where id = p_item for update;
  if not found then
    raise exception 'no such item';
  end if;
  if it.post_id is not null then
    return it.post_id;
  end if;

  insert into public.posts (render_id, social_account_id, platform, external_id, is_trial, posted_at)
  values (p_render, p_account, 'instagram', p_external_id, p_is_trial, p_posted_at)
  returning id into post;

  update public.brand_items
     set status = 'posted', post_id = post, posted_at = p_posted_at, publish_token = null, note = null
   where id = p_item;

  if it.project_id is not null then
    update public.projects set status = 'posted' where id = it.project_id;
  end if;
  return post;
end;
$$;

revoke all on function public.claim_brand_post(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.claim_brand_post(uuid, timestamptz) to service_role;
revoke all on function public.record_brand_post(uuid, uuid, uuid, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.record_brand_post(uuid, uuid, uuid, text, boolean, timestamptz) to service_role;

-- --------------------------------------------------------------- the rest --
-- post_metrics_daily holds LIFETIME totals as of `date` (what Instagram reports), one snapshot a day.
comment on table public.post_metrics_daily is 'Lifetime totals of a post as of `date`, one snapshot per day. Views gained in a period = latest snapshot in it minus the last one before it.';

alter table public.github_installations enable row level security;
alter table public.brands enable row level security;
alter table public.brand_briefs enable row level security;
alter table public.brand_items enable row level security;
alter table public.brand_jobs enable row level security;
alter table public.brand_reports enable row level security;
alter table public.social_account_daily enable row level security;

revoke all on public.github_installations, public.brands, public.brand_briefs, public.brand_items,
  public.brand_jobs, public.brand_reports, public.social_account_daily from anon, authenticated;
grant select on public.github_installations, public.brands, public.brand_briefs, public.brand_items,
  public.brand_jobs, public.brand_reports, public.social_account_daily to authenticated;

create policy "Members read GitHub installations"
  on public.github_installations for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "Members read brands"
  on public.brands for select to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "Members read briefs"
  on public.brand_briefs for select to authenticated
  using (private.can_access_brand(brand_id));

create policy "Members read calendar items"
  on public.brand_items for select to authenticated
  using (private.can_access_brand(brand_id));

create policy "Members read brand jobs"
  on public.brand_jobs for select to authenticated
  using (private.can_access_brand(brand_id));

create policy "Members read brand reports"
  on public.brand_reports for select to authenticated
  using (private.can_access_brand(brand_id));

create policy "Members read follower counts"
  on public.social_account_daily for select to authenticated
  using (exists (
    select 1 from public.social_accounts a
    where a.id = social_account_id and private.is_workspace_member(a.workspace_id)
  ));

-- Live updates for the pages that wait on a job or a render.
alter publication supabase_realtime add table public.brand_jobs, public.brand_items;
