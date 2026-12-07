-- Creator side: apply, partner terms, pack submissions with automatic checks, a manual review queue,
-- view-count proofs, earnings and Stripe Connect payouts.
--
-- Who writes what:
--   * Creators write only their own application and profile text (RLS below). Everything else is written by
--     server code with the service role, which has already checked who is asking.
--   * `profiles.is_admin` marks the people who may use the review queue. It can only be set with the service role
--     or in the SQL editor: `update public.profiles set is_admin = true where id = '<your user id>';`

-- -------------------------------------------------------------- is_admin --
alter table public.profiles add column is_admin boolean not null default false;

-- ------------------------------------------------------- creator_profiles --
create table public.creator_profiles (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  handle        text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  public_name   text not null check (char_length(public_name) between 1 and 80),
  bio           text not null default '' check (char_length(bio) <= 500),
  -- [{label, url}], at most 6. Shown on the public style page; the app only renders http(s) links.
  links         jsonb not null default '[]'::jsonb
    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 6),
  pitch         text not null check (char_length(pitch) between 20 and 2000),
  portfolio_url text check (portfolio_url is null or char_length(portfolio_url) <= 500),
  status        text not null default 'applied' check (status in ('applied', 'approved', 'rejected', 'suspended')),
  review_note   text check (review_note is null or char_length(review_note) <= 2000),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger creator_profiles_set_updated_at
  before update on public.creator_profiles
  for each row execute function private.set_updated_at();

alter table public.creator_profiles enable row level security;

revoke all on public.creator_profiles from anon, authenticated;
grant select on public.creator_profiles to authenticated;
-- status, review_note and reviewed_at are the reviewer's: not in these lists.
grant insert (profile_id, handle, public_name, bio, links, pitch, portfolio_url) on public.creator_profiles to authenticated;
grant update (public_name, bio, links) on public.creator_profiles to authenticated;

create policy "Read own creator profile"
  on public.creator_profiles for select
  to authenticated
  using (profile_id = (select auth.uid()));

create policy "Apply as a creator"
  on public.creator_profiles for insert
  to authenticated
  with check (profile_id = (select auth.uid()) and status = 'applied');

create policy "Approved creators edit their public profile"
  on public.creator_profiles for update
  to authenticated
  using (profile_id = (select auth.uid()) and status = 'approved')
  with check (profile_id = (select auth.uid()) and status = 'approved');

-- ------------------------------------------- partner_terms_acceptances --
-- Append-only record of what was accepted: which terms text, which revenue share, and the rights statement.
create table public.partner_terms_acceptances (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid not null references public.creator_profiles (profile_id) on delete cascade,
  terms_version    text not null check (char_length(terms_version) between 1 and 40),
  -- The creator's share of net revenue from videos made in their style: 0.3000 = 30%.
  revenue_share    numeric(5, 4) not null check (revenue_share > 0 and revenue_share <= 1),
  -- "I own this style, or have the right to license it to Lore Studio and its users." Must be true to insert.
  owns_or_licenses boolean not null check (owns_or_licenses),
  accepted_at      timestamptz not null default now(),
  unique (profile_id, terms_version)
);

alter table public.partner_terms_acceptances enable row level security;

revoke all on public.partner_terms_acceptances from anon, authenticated;
grant select on public.partner_terms_acceptances to authenticated;

create policy "Read own terms acceptances"
  on public.partner_terms_acceptances for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------- styles --
-- Styles are created and published by server code only. A creator may rename their own style.
revoke insert on public.styles from authenticated;
revoke update on public.styles from authenticated;
grant update (name) on public.styles to authenticated;

-- Public preview stills (paths in the public `style-previews` bucket), copied there when a pack is approved.
alter table public.styles add column stills text[] not null default '{}';
grant select (stills) on public.styles to anon, authenticated;

-- A views claim is only ever stored once the reviewer has verified the creator's proof, so the number is never
-- readable before that. (Unverified claims live in `style_view_proofs`.)
update public.styles set views_claimed = null where not views_verified;
alter table public.styles
  add constraint styles_views_claimed_needs_verification check (views_claimed is null or views_verified);

-- ------------------------------------------------------ style_submissions --
-- One uploaded pack (a zip of the creator's repo) and where it is in the pipeline:
--   uploading > queued > checking > in_review | failed;  in_review > approved | rejected | changes_requested
create table public.style_submissions (
  id            uuid primary key default gen_random_uuid(),
  style_id      uuid not null references public.styles (id) on delete cascade,
  creator_id    uuid not null references public.creator_profiles (profile_id) on delete cascade,
  acceptance_id uuid not null references public.partner_terms_acceptances (id) on delete restrict,
  -- The style_versions.version this becomes when approved.
  version       integer not null check (version >= 1),
  status        text not null default 'uploading'
    check (status in ('uploading', 'queued', 'checking', 'failed', 'in_review', 'changes_requested', 'rejected', 'approved')),
  archive_path  text not null,
  archive_bytes bigint check (archive_bytes is null or archive_bytes > 0),
  -- What the checker read out of the pack (validated against StylePackDataSchema before it is saved).
  pack_data     jsonb check (pack_data is null or jsonb_typeof(pack_data) = 'object'),
  manifest      jsonb check (manifest is null or jsonb_typeof(manifest) = 'object'),
  -- Files the checker made, as paths in the private `style-submissions` bucket.
  bundle_path   text,
  preview_path  text,
  sample_paths  text[] not null default '{}',
  reference_paths text[] not null default '{}',
  -- A problem with the checker itself (not with the pack).
  error         text check (error is null or char_length(error) <= 2000),
  review_note   text check (review_note is null or char_length(review_note) <= 2000),
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  attempts      integer not null default 0 check (attempts >= 0),
  locked_by     text,
  heartbeat_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (style_id, version)
);

create index style_submissions_creator_idx on public.style_submissions (creator_id, created_at desc);
create index style_submissions_queue_idx on public.style_submissions (status, created_at)
  where status in ('queued', 'checking', 'in_review');

create trigger style_submissions_set_updated_at
  before update on public.style_submissions
  for each row execute function private.set_updated_at();

alter table public.style_submissions enable row level security;

revoke all on public.style_submissions from anon, authenticated;
-- Creators see their own submissions, but not the worker's lease fields.
grant select (id, style_id, creator_id, version, status, archive_bytes, manifest, preview_path, sample_paths,
              error, review_note, reviewed_at, created_at, updated_at)
  on public.style_submissions to authenticated;

create policy "Creators read their submissions"
  on public.style_submissions for select
  to authenticated
  using (creator_id = (select auth.uid()));

-- ----------------------------------------------------------- style_checks --
create table public.style_checks (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.style_submissions (id) on delete cascade,
  name          text not null check (name in ('manifest', 'static', 'build', 'render', 'logos')),
  status        text not null check (status in ('running', 'passed', 'warn', 'failed', 'skipped')),
  summary       text not null default '' check (char_length(summary) <= 2000),
  detail        jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (submission_id, name)
);

create trigger style_checks_set_updated_at
  before update on public.style_checks
  for each row execute function private.set_updated_at();

alter table public.style_checks enable row level security;

revoke all on public.style_checks from anon, authenticated;
grant select on public.style_checks to authenticated;

create policy "Creators read their check results"
  on public.style_checks for select
  to authenticated
  using (exists (
    select 1 from public.style_submissions s
    where s.id = submission_id and s.creator_id = (select auth.uid())));

-- Takes the next queued submission for a checker. SKIP LOCKED: two checkers never take the same one.
-- A submission whose checker stopped answering goes back in the queue, or fails after p_max_attempts tries.
create function public.claim_style_submission(
  p_worker        text,
  p_stale_seconds integer default 900,
  p_max_attempts  integer default 2
)
returns setof public.style_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.style_submissions;
begin
  update public.style_submissions
     set status    = case when attempts >= p_max_attempts then 'failed' else 'queued' end,
         error     = case when attempts >= p_max_attempts
                          then 'The checker stopped answering (gave up after ' || attempts || ' tries).'
                          else error end,
         locked_by = null
   where status = 'checking'
     and heartbeat_at < now() - make_interval(secs => p_stale_seconds);

  select * into s
    from public.style_submissions
   where status = 'queued'
   order by created_at
   for update skip locked
   limit 1;

  if not found then
    return;
  end if;

  update public.style_submissions
     set status = 'checking', attempts = attempts + 1, locked_by = p_worker, heartbeat_at = now(), error = null
   where id = s.id
   returning * into s;

  return next s;
end;
$$;

revoke all on function public.claim_style_submission(text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_style_submission(text, integer, integer) to service_role;

-- -------------------------------------------------------- style_view_proofs --
-- A creator's claim that their style has been seen N times, with evidence (a link and/or a screenshot).
-- The number only reaches `styles.views_claimed` when the reviewer verifies it.
create table public.style_view_proofs (
  id              uuid primary key default gen_random_uuid(),
  style_id        uuid not null references public.styles (id) on delete cascade,
  creator_id      uuid not null references public.creator_profiles (profile_id) on delete cascade,
  claimed_views   bigint not null check (claimed_views > 0),
  evidence_url    text check (evidence_url is null or char_length(evidence_url) <= 500),
  screenshot_path text,
  note            text not null default '' check (char_length(note) <= 1000),
  status          text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  reviewer_note   text check (reviewer_note is null or char_length(reviewer_note) <= 1000),
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now(),
  check (evidence_url is not null or screenshot_path is not null)
);

create index style_view_proofs_style_idx on public.style_view_proofs (style_id, created_at desc);
create index style_view_proofs_pending_idx on public.style_view_proofs (created_at) where status = 'pending';

alter table public.style_view_proofs enable row level security;

revoke all on public.style_view_proofs from anon, authenticated;
grant select on public.style_view_proofs to authenticated;

create policy "Creators read their proofs"
  on public.style_view_proofs for select
  to authenticated
  using (creator_id = (select auth.uid()));

-- --------------------------------------------------- creator_payout_accounts --
-- The creator's Stripe Connect (Express) account. Written by the app and the Stripe webhook.
create table public.creator_payout_accounts (
  profile_id        uuid primary key references public.creator_profiles (profile_id) on delete cascade,
  stripe_account_id text not null unique check (stripe_account_id ~ '^acct_'),
  details_submitted boolean not null default false,
  payouts_enabled   boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger creator_payout_accounts_set_updated_at
  before update on public.creator_payout_accounts
  for each row execute function private.set_updated_at();

alter table public.creator_payout_accounts enable row level security;

revoke all on public.creator_payout_accounts from anon, authenticated;
grant select (profile_id, details_submitted, payouts_enabled, created_at, updated_at)
  on public.creator_payout_accounts to authenticated;

create policy "Read own payout account"
  on public.creator_payout_accounts for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- --------------------------------------------------------- creator_payouts --
-- One row per creator per month. `period` is the first day of the month the payout covers (UTC).
create table public.creator_payouts (
  id                 uuid primary key default gen_random_uuid(),
  creator_id         uuid not null references public.creator_profiles (profile_id) on delete restrict,
  period             date not null check (extract(day from period) = 1),
  amount_cents       integer not null check (amount_cents > 0),
  currency           text not null default 'usd' check (currency ~ '^[a-z]{3}$'),
  status             text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  stripe_transfer_id text unique,
  error              text check (error is null or char_length(error) <= 1000),
  created_at         timestamptz not null default now(),
  paid_at            timestamptz,
  unique (creator_id, period)
);

alter table public.creator_payouts enable row level security;

revoke all on public.creator_payouts from anon, authenticated;
grant select (id, creator_id, period, amount_cents, currency, status, created_at, paid_at)
  on public.creator_payouts to authenticated;

create policy "Read own payouts"
  on public.creator_payouts for select
  to authenticated
  using (creator_id = (select auth.uid()));

-- ---------------------------------------------------------- style_earnings --
-- What a creator earned from one credit-ledger row (a charge or a refund on a project made in their style).
-- Accrued by `accrue_style_earnings`; locked into a payout by `create_creator_payout`.
create table public.style_earnings (
  id               uuid primary key default gen_random_uuid(),
  style_id         uuid not null references public.styles (id) on delete cascade,
  creator_id       uuid not null references public.creator_profiles (profile_id) on delete restrict,
  project_id       uuid references public.projects (id) on delete set null,
  credit_ledger_id uuid unique references public.credit_ledger (id) on delete set null,
  -- Credits spent (negative for a refund), what they were worth, the share in force, and the creator's cut.
  credits          integer not null,
  gross_cents      integer not null,
  share            numeric(5, 4) not null check (share between 0 and 1),
  amount_cents     integer not null,
  status           text not null default 'accrued' check (status in ('accrued', 'paid')),
  payout_id        uuid references public.creator_payouts (id) on delete restrict,
  created_at       timestamptz not null default now()
);

create index style_earnings_creator_idx on public.style_earnings (creator_id, created_at desc);
create index style_earnings_project_idx on public.style_earnings (project_id);
create index style_earnings_unpaid_idx on public.style_earnings (creator_id) where payout_id is null;

alter table public.style_earnings enable row level security;

revoke all on public.style_earnings from anon, authenticated;
grant select (id, style_id, creator_id, credits, gross_cents, share, amount_cents, status, payout_id, created_at)
  on public.style_earnings to authenticated;

create policy "Read own earnings"
  on public.style_earnings for select
  to authenticated
  using (creator_id = (select auth.uid()));

-- Turns new credit-ledger rows on projects made in a creator's style into earnings. Safe to run as often as you
-- like: a ledger row is accrued once. `p_credit_value_cents` is what one credit is worth to the platform.
-- Not counted: a creator's own projects (so free credits cannot be turned into payouts).
create function public.accrue_style_earnings(p_credit_value_cents integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if p_credit_value_cents is null or p_credit_value_cents <= 0 then
    raise exception 'credit value must be a positive number of cents';
  end if;

  with inserted as (
    insert into public.style_earnings
      (style_id, creator_id, project_id, credit_ledger_id, credits, gross_cents, share, amount_cents)
    select s.id, s.creator_id, l.project_id, l.id,
           -l.delta,
           -l.delta * p_credit_value_cents,
           s.revenue_share,
           round(-l.delta * p_credit_value_cents * s.revenue_share)::integer
      from public.credit_ledger l
      join public.projects pr on pr.id = l.project_id
      join public.style_versions sv on sv.id = pr.style_version_id
      join public.styles s on s.id = sv.style_id
      join public.creator_profiles cp on cp.profile_id = s.creator_id
     where s.revenue_share > 0
       and pr.created_by is distinct from s.creator_id
       and not exists (select 1 from public.style_earnings e where e.credit_ledger_id = l.id)
    on conflict (credit_ledger_id) do nothing
    returning 1
  )
  select count(*) into n from inserted;
  return n;
end;
$$;

revoke all on function public.accrue_style_earnings(integer) from public, anon, authenticated;
grant execute on function public.accrue_style_earnings(integer) to service_role;

-- Locks a creator's unpaid earnings up to the end of `p_period`'s month into one payout row. Returns that row, the
-- existing one if this month was already made (so a retry never double-pays), or nothing if the total is below the
-- minimum (the earnings stay unpaid and carry over to the next month).
create function public.create_creator_payout(p_creator uuid, p_period date, p_min_cents integer default 1000)
returns setof public.creator_payouts
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.creator_payouts;
  total    integer;
  pid      uuid;
  upto     timestamptz;
begin
  -- Serialise runs for one creator.
  perform 1 from public.creator_profiles where profile_id = p_creator for update;

  select * into existing from public.creator_payouts where creator_id = p_creator and period = p_period;
  if found then
    return next existing;
    return;
  end if;

  upto := ((p_period::timestamp + interval '1 month') at time zone 'UTC');
  select coalesce(sum(amount_cents), 0) into total
    from public.style_earnings
   where creator_id = p_creator and payout_id is null and created_at < upto;

  if total < greatest(p_min_cents, 1) then
    return;
  end if;

  insert into public.creator_payouts (creator_id, period, amount_cents)
  values (p_creator, p_period, total)
  returning id into pid;

  update public.style_earnings set payout_id = pid
   where creator_id = p_creator and payout_id is null and created_at < upto;

  return query select * from public.creator_payouts where id = pid;
end;
$$;

revoke all on function public.create_creator_payout(uuid, date, integer) from public, anon, authenticated;
grant execute on function public.create_creator_payout(uuid, date, integer) to service_role;

-- The money moved: the payout and every earning in it are paid.
create function public.finish_creator_payout(p_payout uuid, p_transfer_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.creator_payouts
     set status = 'paid', stripe_transfer_id = p_transfer_id, paid_at = now(), error = null
   where id = p_payout;
  update public.style_earnings set status = 'paid' where payout_id = p_payout;
end;
$$;

revoke all on function public.finish_creator_payout(uuid, text) from public, anon, authenticated;
grant execute on function public.finish_creator_payout(uuid, text) to service_role;

-- ------------------------------------------------------------------ views --
-- Public gallery feed. Same columns as before; the creator's chosen public name wins, and a views claim is only
-- shown once verified.
create or replace view public.style_gallery as
  select
    s.id,
    s.slug,
    s.name,
    coalesce(nullif(cp.public_name, ''), nullif(p.display_name, ''), 'Lore Studio') as creator,
    s.kind,
    s.preview_url,
    case when s.views_verified then s.views_claimed end as views_claimed,
    s.views_verified,
    s.created_at
  from public.styles s
  left join public.profiles p on p.id = s.creator_id
  left join public.creator_profiles cp on cp.profile_id = s.creator_id and cp.status = 'approved'
  where s.status = 'live';

-- One live style, everything its public page shows. `videos` counts finished videos (projects that reached
-- `ready` or `posted`) made in any version of the style, across all users; nothing about them is exposed.
create view public.style_pages as
  select
    s.id,
    s.slug,
    s.name,
    s.kind,
    s.preview_url,
    s.stills,
    s.created_at,
    cp.handle as creator_handle,
    coalesce(nullif(cp.public_name, ''), nullif(p.display_name, ''), 'Lore Studio') as creator_name,
    cp.bio as creator_bio,
    coalesce(cp.links, '[]'::jsonb) as creator_links,
    (
      select count(*)
        from public.projects pr
        join public.style_versions sv on sv.id = pr.style_version_id
       where sv.style_id = s.id and pr.status in ('ready', 'posted')
    )::integer as videos,
    case when s.views_verified then s.views_claimed end as views_claimed,
    s.views_verified
  from public.styles s
  left join public.profiles p on p.id = s.creator_id
  left join public.creator_profiles cp on cp.profile_id = s.creator_id and cp.status = 'approved'
  where s.status = 'live';

revoke all on public.style_pages from anon, authenticated;
grant select on public.style_pages to anon, authenticated;

-- The finished videos made in YOUR styles, for the creator dashboard. Runs as the view owner but only returns
-- rows for the signed-in creator, and never the project's title, idea, owner or workspace.
create view public.creator_style_videos as
  select
    pr.id as video_id,
    s.id as style_id,
    s.name as style_name,
    pr.format,
    pr.length_s,
    pr.status,
    pr.created_at,
    coalesce((select sum(e.amount_cents) from public.style_earnings e where e.project_id = pr.id), 0)::integer as earned_cents
  from public.projects pr
  join public.style_versions sv on sv.id = pr.style_version_id
  join public.styles s on s.id = sv.style_id
  where s.creator_id = (select auth.uid())
    and pr.status in ('ready', 'posted');

revoke all on public.creator_style_videos from anon, authenticated;
grant select on public.creator_style_videos to authenticated;

-- What the signed-in creator earned per style, for the dashboard. Runs as the view owner (project ids are not
-- readable by creators) but only ever returns the caller's own rows. Refunds count as negative earnings.
--   accrued_cents: earned and not yet paid out (including money already locked into a pending payout)
--   paid_cents:    sent to their bank
--   month_cents:   earned so far this month (UTC)
create view public.creator_earnings_by_style as
  select
    s.id as style_id,
    s.name as style_name,
    count(distinct e.project_id)::integer as videos,
    coalesce(sum(e.credits), 0)::integer as credits,
    coalesce(sum(e.amount_cents) filter (where e.status = 'accrued'), 0)::integer as accrued_cents,
    coalesce(sum(e.amount_cents) filter (where e.status = 'paid'), 0)::integer as paid_cents,
    coalesce(sum(e.amount_cents) filter (where e.created_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'), 0)::integer as month_cents
  from public.styles s
  left join public.style_earnings e on e.style_id = s.id
  where s.creator_id = (select auth.uid())
  group by s.id, s.name;

revoke all on public.creator_earnings_by_style from anon, authenticated;
grant select on public.creator_earnings_by_style to authenticated;

-- Creators the monthly payout run has to look at: unpaid earnings, or a payout that is not paid yet.
create function public.creators_owed()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select creator_id from public.style_earnings where payout_id is null
  union
  select creator_id from public.creator_payouts where status <> 'paid';
$$;

revoke all on function public.creators_owed() from public, anon, authenticated;
grant execute on function public.creators_owed() to service_role;

-- ---------------------------------------------------------------- storage --
-- style-submissions: private. <creator_id>/<submission_id>/pack.zip (uploaded with a signed URL) and the files the
--   checker makes next to it. creator-proofs: private screenshots. style-previews: PUBLIC, written only when a pack
--   is approved. No storage policies on purpose: the app uses the service role and hands out signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('style-submissions', 'style-submissions', false, 52428800, null),
       ('creator-proofs', 'creator-proofs', false, 8388608, array['image/png', 'image/jpeg', 'image/webp']),
       ('style-previews', 'style-previews', true, 26214400, array['image/png', 'image/jpeg', 'image/webp', 'video/mp4'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
