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
