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
