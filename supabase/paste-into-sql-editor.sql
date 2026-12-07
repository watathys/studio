-- ===== 20261203120002_reset_early_schema.sql =====
-- 0001 created early placeholder versions of `styles` and `credit_ledger`
-- (plus a balance view). The real schema in the later migrations replaces them.
-- `if exists` keeps this safe whether or not 0001 was applied with data.
-- `waitlist` from 0001 is kept as is.
drop view  if exists public.credit_balances;
drop table if exists public.credit_ledger;
drop table if exists public.styles;

-- ===== 20261203120003_profiles_workspaces.sql =====
-- Profiles, workspaces (agencies can share) and workspace members.
-- RLS is enabled on every table. Anything not granted below is service-role only.

-- Helper functions live in `private`, which is not exposed over the REST API.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- --------------------------------------------------------------- profiles --
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  plan         text not null default 'free' check (plan in ('free', 'pro', 'agency')),
  credits      integer not null default 0 check (credits >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;

-- Users may read their own row and change ONLY their display name.
-- plan and credits change server-side (Stripe webhook, credit ledger).
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "Read own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Update own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ------------------------------------------------------------- workspaces --
create table public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  role         text not null check (role in ('owner', 'editor')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, profile_id)
);

create index workspace_members_profile_idx on public.workspace_members (profile_id);

-- Membership checks bypass RLS (security definer) so policies on
-- workspace_members can use them without recursing into themselves.
create function private.is_workspace_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.profile_id = (select auth.uid())
  );
$$;

create function private.is_workspace_owner(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.profile_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Whoever creates a workspace becomes its owner.
create function private.add_workspace_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_members (workspace_id, profile_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger workspaces_add_owner
  after insert on public.workspaces
  for each row execute function private.add_workspace_owner();

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;

revoke all on public.workspaces, public.workspace_members from anon, authenticated;
grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;

-- created_by is included in select so `insert ... returning` works for the
-- creator before the owner row is visible.
create policy "Members read workspace"
  on public.workspaces for select
  to authenticated
  using (private.is_workspace_member(id) or created_by = (select auth.uid()));

create policy "Create own workspace"
  on public.workspaces for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "Owners update workspace"
  on public.workspaces for update
  to authenticated
  using (private.is_workspace_owner(id))
  with check (private.is_workspace_owner(id));

create policy "Owners delete workspace"
  on public.workspaces for delete
  to authenticated
  using (private.is_workspace_owner(id));

create policy "Members read membership"
  on public.workspace_members for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "Owners add members"
  on public.workspace_members for insert
  to authenticated
  with check (private.is_workspace_owner(workspace_id));

create policy "Owners change roles"
  on public.workspace_members for update
  to authenticated
  using (private.is_workspace_owner(workspace_id))
  with check (private.is_workspace_owner(workspace_id));

-- Owners remove anyone; any member may remove themselves (leave).
create policy "Owners remove members or members leave"
  on public.workspace_members for delete
  to authenticated
  using (private.is_workspace_owner(workspace_id) or profile_id = (select auth.uid()));

-- Names of the people in your workspaces, without exposing their plan/credits.
-- Runs as the view owner (bypasses profiles RLS) but filters to your workspaces.
create view public.workspace_people as
  select m.workspace_id, m.profile_id, m.role, p.display_name
  from public.workspace_members m
  join public.profiles p on p.id = m.profile_id
  where private.is_workspace_member(m.workspace_id);

revoke all on public.workspace_people from anon, authenticated;
grant select on public.workspace_people to authenticated;

-- ------------------------------------------------------------- new signups --
-- Every new auth user gets a profile and a personal workspace they own.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  insert into public.workspaces (name, created_by)
  values (case when v_name = '' then 'My workspace' else v_name || '''s workspace' end, new.id);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill anyone who signed up before this migration.
insert into public.profiles (id, display_name)
select u.id, split_part(coalesce(u.email, ''), '@', 1)
from auth.users u
on conflict (id) do nothing;

insert into public.workspaces (name, created_by)
select 'My workspace', p.id
from public.profiles p
where not exists (select 1 from public.workspace_members m where m.profile_id = p.id);

-- ===== 20261203120004_styles.sql =====
-- Styles (public once live) and their versions (private to the creator).

create table public.styles (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name           text not null check (char_length(name) between 1 and 120),
  creator_id     uuid references public.profiles (id) on delete set null,  -- null = made by Lore Studio
  kind           text not null check (kind in ('2d', '3d')),
  preview_url    text,
  status         text not null default 'draft' check (status in ('draft', 'review', 'live')),
  revenue_share  numeric(5, 4) not null default 0 check (revenue_share between 0 and 1),  -- 0.3000 = 30%
  views_claimed  bigint check (views_claimed >= 0),
  views_verified boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index styles_creator_idx on public.styles (creator_id);
create index styles_status_idx on public.styles (status);

create trigger styles_set_updated_at
  before update on public.styles
  for each row execute function private.set_updated_at();

alter table public.styles enable row level security;

-- Column grants: revenue_share (deal terms) and the admin-only flags are not
-- readable or writable from the browser. Always select explicit columns on
-- `styles`; `select *` is refused for client roles by design.
revoke all on public.styles from anon, authenticated;
grant select (id, slug, name, creator_id, kind, preview_url, status, views_claimed, views_verified, created_at, updated_at)
  on public.styles to anon, authenticated;
grant insert (slug, name, creator_id, kind, preview_url, views_claimed)
  on public.styles to authenticated;
grant update (slug, name, kind, preview_url, status, views_claimed)
  on public.styles to authenticated;
grant delete on public.styles to authenticated;

create policy "Live styles are public; creators see their own"
  on public.styles for select
  to anon, authenticated
  using (status = 'live' or creator_id = (select auth.uid()));

create policy "Creators add draft styles"
  on public.styles for insert
  to authenticated
  with check (creator_id = (select auth.uid()) and status = 'draft');

-- Creators edit and submit for review. Only an admin (service role) sets live.
create policy "Creators edit their draft or in-review styles"
  on public.styles for update
  to authenticated
  using (creator_id = (select auth.uid()) and status in ('draft', 'review'))
  with check (creator_id = (select auth.uid()) and status in ('draft', 'review'));

create policy "Creators delete their draft styles"
  on public.styles for delete
  to authenticated
  using (creator_id = (select auth.uid()) and status = 'draft');

-- Public gallery feed: live styles with the creator's display name.
-- Runs as the view owner so it can read profiles; exposes only safe columns.
create view public.style_gallery as
  select
    s.id,
    s.slug,
    s.name,
    coalesce(nullif(p.display_name, ''), 'Lore Studio') as creator,
    s.kind,
    s.preview_url,
    s.views_claimed,
    s.views_verified,
    s.created_at
  from public.styles s
  left join public.profiles p on p.id = s.creator_id
  where s.status = 'live';

revoke all on public.style_gallery from anon, authenticated;
grant select on public.style_gallery to anon, authenticated;

-- ---------------------------------------------------------- style_versions --
-- The catalog and guide are the creator's IP: visible to the creator and to
-- server code (service role), not to other users.
create table public.style_versions (
  id               uuid primary key default gen_random_uuid(),
  style_id         uuid not null references public.styles (id) on delete cascade,
  version          integer not null check (version >= 1),
  catalog          jsonb not null default '{}'::jsonb,
  guide_md         text not null default '',
  reference_frames text[] not null default '{}',
  created_at       timestamptz not null default now(),
  unique (style_id, version)
);

alter table public.style_versions enable row level security;

revoke all on public.style_versions from anon, authenticated;
grant select, insert, update, delete on public.style_versions to authenticated;

create policy "Creators read their style versions"
  on public.style_versions for select
  to authenticated
  using (exists (select 1 from public.styles s where s.id = style_id and s.creator_id = (select auth.uid())));

create policy "Creators add versions"
  on public.style_versions for insert
  to authenticated
  with check (exists (select 1 from public.styles s where s.id = style_id and s.creator_id = (select auth.uid())));

-- Versions of a live style are frozen (projects may depend on them).
create policy "Creators edit versions until live"
  on public.style_versions for update
  to authenticated
  using (exists (
    select 1 from public.styles s
    where s.id = style_id and s.creator_id = (select auth.uid()) and s.status <> 'live'))
  with check (exists (
    select 1 from public.styles s
    where s.id = style_id and s.creator_id = (select auth.uid()) and s.status <> 'live'));

create policy "Creators delete versions until live"
  on public.style_versions for delete
  to authenticated
  using (exists (
    select 1 from public.styles s
    where s.id = style_id and s.creator_id = (select auth.uid()) and s.status <> 'live'));

-- ===== 20261203120005_projects_pipeline.sql =====
-- Projects and everything the pipeline produces for them.
-- Access rule: you can see/touch a project's rows if you belong to its workspace.
--   * User-edited content (projects, scripts, hooks, revision notes): members read + write.
--   * Machine-made output (voice takes, shot lists, renders, jobs): members read only;
--     the pipeline writes with the service role.

-- --------------------------------------------------------------- projects --
create table public.projects (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces (id) on delete cascade,
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 200),
  format           text not null check (format in ('story', 'explainer', 'howto', 'brand')),
  idea             text not null default '',
  style_version_id uuid references public.style_versions (id) on delete restrict,
  length_s         integer not null default 45 check (length_s between 30 and 60),
  status           text not null default 'draft'
    check (status in ('draft', 'scripting', 'voicing', 'planning', 'rendering', 'qa', 'ready', 'posted', 'failed')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index projects_workspace_idx on public.projects (workspace_id, created_at desc);

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function private.set_updated_at();

-- Access helpers (security definer so they work regardless of the caller's RLS).
create function private.can_access_project(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects pr
    join public.workspace_members m on m.workspace_id = pr.workspace_id
    where pr.id = p and m.profile_id = (select auth.uid())
  );
$$;

-- Users may only attach a style version whose style is live (or their own).
create function private.style_version_usable(v uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select v is null or exists (
    select 1
    from public.style_versions sv
    join public.styles s on s.id = sv.style_id
    where sv.id = v and (s.status = 'live' or s.creator_id = (select auth.uid()))
  );
$$;

alter table public.projects enable row level security;

revoke all on public.projects from anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;

create policy "Members read projects"
  on public.projects for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

create policy "Members create projects"
  on public.projects for insert
  to authenticated
  with check (
    private.is_workspace_member(workspace_id)
    and created_by = (select auth.uid())
    and private.style_version_usable(style_version_id)
  );

create policy "Members update projects"
  on public.projects for update
  to authenticated
  using (private.is_workspace_member(workspace_id))
  with check (
    private.is_workspace_member(workspace_id)
    and private.style_version_usable(style_version_id)
  );

create policy "Owners delete projects"
  on public.projects for delete
  to authenticated
  using (private.is_workspace_owner(workspace_id));

-- ---------------------------------------------------------------- scripts --
create table public.scripts (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  version     integer not null check (version >= 1),
  body        jsonb not null default '[]'::jsonb check (jsonb_typeof(body) = 'array'),  -- [{line, source_url?}]
  approved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (project_id, version)
);

-- ------------------------------------------------------------------ hooks --
create table public.hooks (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  letter     text not null check (letter in ('A', 'B', 'C', 'D', 'E')),
  formula    text not null,
  spoken     text not null,
  on_screen  text not null default '',
  score      integer check (score between 0 and 100),
  approved   boolean not null default false,
  created_at timestamptz not null default now(),
  unique (project_id, letter)
);

-- ------------------------------------------------------------ voice_takes --
create table public.voice_takes (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  part       text not null check (part in ('body', 'hook_A', 'hook_B', 'hook_C', 'hook_D', 'hook_E')),
  voice_id   text not null,
  audio_path text not null,
  words      jsonb not null default '[]'::jsonb check (jsonb_typeof(words) = 'array'),  -- [{w, s, e}] seconds
  duration_s numeric(8, 3) not null check (duration_s > 0),
  created_at timestamptz not null default now()
);

create index voice_takes_project_idx on public.voice_takes (project_id, part, created_at desc);

-- -------------------------------------------------------------- shot_lists --
create table public.shot_lists (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version    integer not null check (version >= 1),
  json       jsonb not null,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

-- ---------------------------------------------------------------- renders --
create table public.renders (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects (id) on delete cascade,
  shot_list_version integer not null,
  kind              text not null check (kind in ('still', 'shot', 'draft', 'final')),
  hook_letter       text check (hook_letter in ('A', 'B', 'C', 'D', 'E')),
  path              text,
  status            text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  progress          integer not null default 0 check (progress between 0 and 100),
  error             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  foreign key (project_id, shot_list_version) references public.shot_lists (project_id, version)
);

create index renders_project_idx on public.renders (project_id, created_at desc);

create trigger renders_set_updated_at
  before update on public.renders
  for each row execute function private.set_updated_at();

create function private.can_access_render(r uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.renders rn
    join public.projects pr on pr.id = rn.project_id
    join public.workspace_members m on m.workspace_id = pr.workspace_id
    where rn.id = r and m.profile_id = (select auth.uid())
  );
$$;

-- --------------------------------------------------------- revision_notes --
-- Click-to-note: x/y are 0..1 positions inside the frame.
create table public.revision_notes (
  id         uuid primary key default gen_random_uuid(),
  render_id  uuid not null references public.renders (id) on delete cascade,
  frame      integer not null check (frame >= 0),
  x          real not null check (x between 0 and 1),
  y          real not null check (y between 0 and 1),
  shot_id    text not null,
  object_id  text,
  note       text not null check (char_length(note) between 1 and 2000),
  status     text not null default 'open' check (status in ('open', 'applied', 'dismissed')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index revision_notes_render_idx on public.revision_notes (render_id, status);

-- ------------------------------------------------------------------- jobs --
create table public.jobs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  type        text not null check (type in ('script', 'voice', 'plan', 'render', 'qa', 'notify', 'post')),
  status      text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'canceled')),
  attempts    integer not null default 0 check (attempts >= 0),
  payload     jsonb not null default '{}'::jsonb,
  result      jsonb,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz,
  updated_at  timestamptz not null default now()
);

create index jobs_project_idx on public.jobs (project_id, created_at desc);
create index jobs_queue_idx on public.jobs (status, created_at) where status in ('queued', 'running');

create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function private.set_updated_at();

-- ------------------------------------------------- RLS for project tables --
alter table public.scripts enable row level security;
alter table public.hooks enable row level security;
alter table public.voice_takes enable row level security;
alter table public.shot_lists enable row level security;
alter table public.renders enable row level security;
alter table public.revision_notes enable row level security;
alter table public.jobs enable row level security;

revoke all on public.scripts, public.hooks, public.voice_takes, public.shot_lists,
              public.renders, public.revision_notes, public.jobs
  from anon, authenticated;

-- Members read and write user-edited content.
grant select, insert, update, delete on public.scripts, public.hooks to authenticated;
grant select, insert, update, delete on public.revision_notes to authenticated;
-- Members only read machine-made output.
grant select on public.voice_takes, public.shot_lists, public.renders, public.jobs to authenticated;

create policy "Members manage scripts"
  on public.scripts for all
  to authenticated
  using (private.can_access_project(project_id))
  with check (private.can_access_project(project_id));

create policy "Members manage hooks"
  on public.hooks for all
  to authenticated
  using (private.can_access_project(project_id))
  with check (private.can_access_project(project_id));

create policy "Members read voice takes"
  on public.voice_takes for select
  to authenticated
  using (private.can_access_project(project_id));

create policy "Members read shot lists"
  on public.shot_lists for select
  to authenticated
  using (private.can_access_project(project_id));

create policy "Members read renders"
  on public.renders for select
  to authenticated
  using (private.can_access_project(project_id));

create policy "Members read jobs"
  on public.jobs for select
  to authenticated
  using (private.can_access_project(project_id));

create policy "Members read revision notes"
  on public.revision_notes for select
  to authenticated
  using (private.can_access_render(render_id));

create policy "Members add revision notes"
  on public.revision_notes for insert
  to authenticated
  with check (private.can_access_render(render_id) and created_by = (select auth.uid()));

create policy "Members update revision notes"
  on public.revision_notes for update
  to authenticated
  using (private.can_access_render(render_id))
  with check (private.can_access_render(render_id));

create policy "Members delete revision notes"
  on public.revision_notes for delete
  to authenticated
  using (private.can_access_render(render_id));

-- ===== 20261203120006_social_credits.sql =====
-- Social accounts, posts, daily metrics, and the credit ledger.

-- --------------------------------------------------------- social_accounts --
create table public.social_accounts (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  platform     text not null check (platform in ('instagram')),
  external_id  text not null,
  handle       text not null,
  status       text not null default 'connected' check (status in ('connected', 'expired', 'revoked')),
  created_at   timestamptz not null default now(),
  unique (workspace_id, platform, external_id)
);

-- OAuth tokens live in their own table with NO policies and NO grants, so they
-- can never leak through a `select *` on social_accounts. Service role only.
create table public.social_account_tokens (
  social_account_id uuid primary key references public.social_accounts (id) on delete cascade,
  access_token      text not null,
  expires_at        timestamptz,
  updated_at        timestamptz not null default now()
);

alter table public.social_accounts enable row level security;
alter table public.social_account_tokens enable row level security;

revoke all on public.social_accounts, public.social_account_tokens from anon, authenticated;
grant select on public.social_accounts to authenticated;

create policy "Members read social accounts"
  on public.social_accounts for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

-- ------------------------------------------------------------------ posts --
create table public.posts (
  id                uuid primary key default gen_random_uuid(),
  render_id         uuid not null references public.renders (id) on delete cascade,
  social_account_id uuid references public.social_accounts (id) on delete set null,
  platform          text not null check (platform in ('instagram')),
  external_id       text not null,
  is_trial          boolean not null default true,
  posted_at         timestamptz not null default now(),
  unique (platform, external_id)
);

create index posts_render_idx on public.posts (render_id);

create function private.can_access_post(po uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts p
    join public.renders rn on rn.id = p.render_id
    join public.projects pr on pr.id = rn.project_id
    join public.workspace_members m on m.workspace_id = pr.workspace_id
    where p.id = po and m.profile_id = (select auth.uid())
  );
$$;

create table public.post_metrics_daily (
  post_id  uuid not null references public.posts (id) on delete cascade,
  date     date not null,
  views    bigint not null default 0 check (views >= 0),
  likes    bigint not null default 0 check (likes >= 0),
  shares   bigint not null default 0 check (shares >= 0),
  saves    bigint not null default 0 check (saves >= 0),
  comments bigint not null default 0 check (comments >= 0),
  primary key (post_id, date)
);

alter table public.posts enable row level security;
alter table public.post_metrics_daily enable row level security;

revoke all on public.posts, public.post_metrics_daily from anon, authenticated;
grant select on public.posts, public.post_metrics_daily to authenticated;

create policy "Members read posts"
  on public.posts for select
  to authenticated
  using (private.can_access_render(render_id));

create policy "Members read post metrics"
  on public.post_metrics_daily for select
  to authenticated
  using (private.can_access_post(post_id));

-- ----------------------------------------------------------- credit_ledger --
-- Append-only. profiles.credits is kept in sync by the trigger below, and the
-- `credits >= 0` check on profiles makes overspending fail the insert.
create table public.credit_ledger (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  delta      integer not null check (delta <> 0),
  reason     text not null,
  project_id uuid references public.projects (id) on delete set null,
  created_at timestamptz not null default now()
);

create index credit_ledger_profile_idx on public.credit_ledger (profile_id, created_at desc);

create function private.apply_credit_delta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set credits = credits + new.delta where id = new.profile_id;
  return new;
end;
$$;

create trigger credit_ledger_apply_delta
  after insert on public.credit_ledger
  for each row execute function private.apply_credit_delta();

alter table public.credit_ledger enable row level security;

revoke all on public.credit_ledger from anon, authenticated;
grant select on public.credit_ledger to authenticated;

create policy "Read own credit ledger"
  on public.credit_ledger for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- ===== 20261203120007_realtime.sql =====
-- Live progress in the browser: renders and jobs stream over Supabase Realtime.
-- Realtime respects the select policies above, so users only receive events
-- for projects in their workspaces.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;  -- already exists on hosted Supabase
  end if;
end;
$$;

alter publication supabase_realtime add table public.renders, public.jobs;

-- ===== 20261203120008_voice.sql =====
-- Voice step: which ElevenLabs voice a project uses, and a private bucket for the audio.

alter table public.projects
  add column voice_id text check (voice_id is null or char_length(voice_id) between 10 and 64);

-- Private bucket, files at <project_id>/<run_id>/<part>.wav. No storage policies on purpose:
-- only the service role (the voice step) writes it, and the web app hands out short-lived
-- signed URLs after checking project access with RLS.
insert into storage.buckets (id, name, public)
values ('voice', 'voice', false)
on conflict (id) do nothing;

-- ===== seed.sql (sample styles) =====
-- Optional sample styles so the landing gallery is not empty.
-- creator_id is null, so they show as "by Lore Studio".
-- Set preview_url to a real looping clip (mp4/webm) when you have one.
insert into public.styles (slug, name, kind, status) values
  ('paper-cut-noir',  'Paper-Cut Noir',  '2d', 'live'),
  ('warm-claymation', 'Warm Claymation', '3d', 'live'),
  ('ink-and-neon',    'Ink & Neon',      '2d', 'live'),
  ('storybook-oil',   'Storybook Oil',   '2d', 'live')
on conflict (slug) do nothing;

-- ===== 20261203120009_plan.sql =====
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

-- ===== 20261203120010_sound.sql =====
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

-- ===== 20261203120011_render_pipeline.sql =====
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

-- ===== 20261203120012_review.sql =====
-- Review page: a note is either a pin on a frame or a whole-shot note ("Remake this shot"),
-- and "Apply notes" is a job (`revise`) the pipeline can run.

alter table public.revision_notes
  add column kind text not null default 'pin' check (kind in ('pin', 'shot'));

alter table public.jobs drop constraint jobs_type_check;
alter table public.jobs
  add constraint jobs_type_check
  check (type in ('script', 'voice', 'plan', 'sound', 'render', 'qa', 'notify', 'post', 'revise'));

-- ===== 20261203120013_what_changed.sql =====
-- "Apply notes" saves a new shot list version and says what changed in it (shown next to the version on the review page).
-- Written only by the service role (the `revise` task); members read it with the rest of the row.

alter table public.shot_lists
  add column changes jsonb check (changes is null or jsonb_typeof(changes) = 'object');
