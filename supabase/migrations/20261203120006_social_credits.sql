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
