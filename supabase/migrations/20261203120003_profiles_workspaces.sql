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
