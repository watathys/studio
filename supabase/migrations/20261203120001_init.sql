-- Lore Studio: initial schema. RLS is enabled on every table.
-- Run in Supabase Dashboard > SQL Editor, or `supabase db push`.

-- ---------------------------------------------------------------- styles --
-- Public gallery of style packs shown on the landing page.
-- Writes: service role only (no write policies).
create table public.styles (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  creator     text not null,
  preview_url text,
  poster_url  text,
  is_public   boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.styles enable row level security;

revoke all on public.styles from anon, authenticated;
grant select on public.styles to anon, authenticated;

create policy "Public styles are readable by everyone"
  on public.styles for select
  to anon, authenticated
  using (is_public);

-- -------------------------------------------------------------- waitlist --
-- Written only by the server action (service role). No policies = no access
-- for anon/authenticated, so the list cannot be read or spammed via the API.
create table public.waitlist (
  id               uuid primary key default gen_random_uuid(),
  email            text not null check (char_length(email) <= 254),
  idea             text not null check (char_length(idea) between 3 and 1000),
  instagram_handle text check (instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  created_at       timestamptz not null default now()
);

create unique index waitlist_email_key on public.waitlist (lower(email));

alter table public.waitlist enable row level security;

revoke all on public.waitlist from anon, authenticated;

-- ---------------------------------------------------------------- credits --
-- Append-only ledger. Users can read their own rows; only the service role
-- (Stripe webhook, pipeline jobs) writes.
create table public.credit_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  delta      integer not null check (delta <> 0),
  reason     text not null,
  created_at timestamptz not null default now()
);

create index credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);

alter table public.credit_ledger enable row level security;

revoke all on public.credit_ledger from anon, authenticated;
grant select on public.credit_ledger to authenticated;

create policy "Users read their own ledger"
  on public.credit_ledger for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Balance per user. security_invoker makes the view obey the ledger's RLS.
create view public.credit_balances
  with (security_invoker = true) as
  select user_id, sum(delta)::bigint as balance
  from public.credit_ledger
  group by user_id;

revoke all on public.credit_balances from anon, authenticated;
grant select on public.credit_balances to authenticated;
