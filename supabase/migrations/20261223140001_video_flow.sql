-- The video flow, one tab per stage:
--   Video ideas      idea > (skipped)
--   Video generation scripting > in_review
--   Review           approved (being made) > draft_ready > rendering, with at most two rounds of changes
--   Calendar         finished > scheduled > posted
-- An idea has no date any more: the founder picks one when the video is finished. A video can go to several platforms,
-- so each platform it goes to is a row of its own (`brand_item_posts`).

-- ------------------------------------------------------------------ brands --
-- What the script team learns from when the brand has no posts of its own yet: the results file the founder gave.
alter table public.brands add column past_results jsonb;

update public.brands b
   set past_results = (
     select j.payload -> 'results'
       from public.brand_jobs j
      where j.brand_id = b.id and j.kind in ('week', 'script') and j.payload -> 'results' is not null
      order by j.created_at desc
      limit 1
   );

-- -------------------------------------------------------------- platforms --
alter table public.social_accounts drop constraint social_accounts_platform_check;
alter table public.social_accounts
  add constraint social_accounts_platform_check check (platform in ('instagram', 'tiktok', 'youtube'));
alter table public.posts drop constraint posts_platform_check;
alter table public.posts
  add constraint posts_platform_check check (platform in ('instagram', 'tiktok', 'youtube'));

-- TikTok and YouTube access tokens last hours or a day; this gets the next one. Still service role only.
alter table public.social_account_tokens add column refresh_token text;

-- The accounts a brand posts to: at most one per platform.
create table public.brand_accounts (
  brand_id          uuid not null references public.brands (id) on delete cascade,
  platform          text not null check (platform in ('instagram', 'tiktok', 'youtube')),
  social_account_id uuid not null references public.social_accounts (id) on delete cascade,
  created_at        timestamptz not null default now(),
  primary key (brand_id, platform)
);
create index brand_accounts_account_idx on public.brand_accounts (social_account_id);

insert into public.brand_accounts (brand_id, platform, social_account_id)
select b.id, a.platform, a.id
  from public.brands b
  join public.social_accounts a on a.id = b.social_account_id;

-- ------------------------------------------------------- brand_item_posts --
-- One platform one video goes to, and how posting there went.
create table public.brand_item_posts (
  id                uuid primary key default gen_random_uuid(),
  item_id           uuid not null references public.brand_items (id) on delete cascade,
  brand_id          uuid not null references public.brands (id) on delete cascade,
  platform          text not null check (platform in ('instagram', 'tiktok', 'youtube')),
  social_account_id uuid references public.social_accounts (id) on delete set null,
  status            text not null default 'scheduled' check (status in ('scheduled', 'posting', 'posted', 'needs_attention', 'failed')),
  -- What the platform wants decided per post (TikTok: who can see it, comments, duets, stitches).
  options           jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  -- Where a half-finished publish can pick up again. Can be a private upload link, so browsers cannot read it.
  publish_token     text,
  attempts          integer not null default 0 check (attempts >= 0),
  note              text check (note is null or char_length(note) <= 1000),
  post_id           uuid references public.posts (id) on delete set null,
  posted_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (item_id, platform)
);
create index brand_item_posts_brand_idx on public.brand_item_posts (brand_id);
create index brand_item_posts_work_idx on public.brand_item_posts (status) where status in ('scheduled', 'posting');

create trigger brand_item_posts_set_updated_at
  before update on public.brand_item_posts
  for each row execute function private.set_updated_at();

insert into public.brand_item_posts (item_id, brand_id, platform, social_account_id, status, post_id, posted_at)
select i.id, i.brand_id, p.platform, p.social_account_id, 'posted', p.id, p.posted_at
  from public.brand_items i
  join public.posts p on p.id = i.post_id;

-- ------------------------------------------------------------ brand_items --
drop index public.brand_items_work_idx;
alter table public.brand_items drop constraint brand_items_status_check;
alter table public.brand_items alter column scheduled_for drop not null;
alter table public.brand_items
  add column revision_rounds integer not null default 0 check (revision_rounds between 0 and 2);

-- Dates the planner gave were never picked by a person, so only videos that are out keep theirs.
update public.brand_items
   set note = 'This was being posted when the app was updated. Check the account before you schedule it.'
 where status = 'posting';
update public.brand_items
   set status = case when final_render_id is null then 'failed' else 'finished' end
 where status in ('scheduled', 'posting', 'needs_attention');
update public.brand_items set scheduled_for = null where status <> 'posted';

alter table public.brand_items
  add constraint brand_items_status_check
  check (status in ('idea', 'skipped', 'scripting', 'in_review', 'approved', 'draft_ready', 'rendering', 'finished', 'scheduled', 'posted', 'failed'));
alter table public.brand_items
  add constraint brand_items_scheduled_has_date check (status <> 'scheduled' or scheduled_for is not null);
create index brand_items_work_idx on public.brand_items (status) where status in ('scripting', 'approved', 'rendering', 'scheduled');

drop function public.claim_brand_post(uuid, timestamptz);
drop function public.record_brand_post(uuid, uuid, uuid, text, boolean, timestamptz);
alter table public.brand_items drop column publish_token, drop column attempts;

-- The calendar's rhythm, automatic posting and the hold are gone: a person now picks every video's day and platforms.
alter table public.brands
  drop column auto_post,
  drop column hold_flagged,
  drop column posts_per_week,
  drop column social_account_id;

-- --------------------------------------------------------- revision_notes --
-- A circle drawn on the frame: x and y are its middle, w and h its size, all as parts of the frame.
alter table public.revision_notes
  add column w real check (w > 0 and w <= 1),
  add column h real check (h > 0 and h <= 1),
  add constraint revision_notes_circle_whole check ((w is null) = (h is null));

-- --------------------------------------------------------------- the day ---
-- Marks a video posted once nothing is left to post. Called with the item locked.
create function private.settle_brand_item(p_item uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  first_post public.brand_item_posts;
begin
  if exists (select 1 from public.brand_item_posts where item_id = p_item and status <> 'posted') then
    return;
  end if;
  select * into first_post from public.brand_item_posts where item_id = p_item order by posted_at limit 1;
  if not found then
    return;
  end if;
  update public.brand_items
     set status = 'posted', post_id = coalesce(post_id, first_post.post_id), posted_at = coalesce(posted_at, first_post.posted_at), note = null
   where id = p_item;
  update public.projects set status = 'posted'
   where id = (select project_id from public.brand_items where id = p_item);
end;
$$;

-- Where a half-sent upload was when its post was taken off or moved. A platform can still put such a video out, so when
-- the same video goes to the same account again, that upload is carried on instead of a second one being started.
create table private.half_sent_posts (
  item_id           uuid not null references public.brand_items (id) on delete cascade,
  social_account_id uuid not null references public.social_accounts (id) on delete cascade,
  publish_token     text not null,
  primary key (item_id, social_account_id)
);
revoke all on private.half_sent_posts from public, anon, authenticated, service_role;

create function private.remember_half_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- When the video or the account itself is being deleted there is nothing left to carry on.
  insert into private.half_sent_posts (item_id, social_account_id, publish_token)
  select i.id, a.id, old.publish_token
    from public.brand_items i, public.social_accounts a
   where i.id = old.item_id and a.id = old.social_account_id
  on conflict (item_id, social_account_id) do update set publish_token = excluded.publish_token;
  return old;
end;
$$;

create function private.resume_half_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.half_sent_posts
   where item_id = new.item_id and social_account_id = new.social_account_id
  returning publish_token into new.publish_token;
  return new;
end;
$$;

create trigger brand_item_posts_remember_half_sent
  after delete on public.brand_item_posts
  for each row when (old.publish_token is not null)
  execute function private.remember_half_sent();
create trigger brand_item_posts_resume_half_sent
  before insert on public.brand_item_posts
  for each row when (new.publish_token is null and new.status = 'scheduled')
  execute function private.resume_half_sent();

-- Puts a finished video on a day, or moves it. p_posts: [{"platform": "tiktok", "options": {...}}]; only platforms the
-- brand has an account for count. Platforms it is already on stay as they are. False when the video is not finished,
-- is being posted right now, or is already out.
create function public.schedule_brand_item(p_item uuid, p_when timestamptz, p_posts jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  it public.brand_items;
begin
  select * into it from public.brand_items where id = p_item for update;
  if not found or it.status not in ('finished', 'scheduled') or it.final_render_id is null then
    return false;
  end if;
  -- Locked, so a scheduler claiming one of these waits, and then finds it gone or moved.
  perform 1 from public.brand_item_posts where item_id = p_item for update;
  if exists (select 1 from public.brand_item_posts where item_id = p_item and status = 'posting') then
    return false;
  end if;

  delete from public.brand_item_posts where item_id = p_item and status <> 'posted';
  insert into public.brand_item_posts (item_id, brand_id, platform, social_account_id, options)
  select p_item, it.brand_id, a.platform, a.social_account_id, coalesce(want.value -> 'options', '{}'::jsonb)
    from jsonb_array_elements(p_posts) as want
    join public.brand_accounts a on a.brand_id = it.brand_id and a.platform = want.value ->> 'platform'
  on conflict (item_id, platform) do nothing;

  update public.brand_items set status = 'scheduled', scheduled_for = p_when, note = null where id = p_item;
  perform private.settle_brand_item(p_item);
  return true;
end;
$$;

-- Takes a video off the calendar. False when it is being posted, or is already out somewhere.
create function public.unschedule_brand_item(p_item uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.brand_items where id = p_item and status = 'scheduled' for update;
  if not found then
    return false;
  end if;
  perform 1 from public.brand_item_posts where item_id = p_item for update;
  if exists (select 1 from public.brand_item_posts where item_id = p_item and status in ('posting', 'posted')) then
    return false;
  end if;
  delete from public.brand_item_posts where item_id = p_item;
  update public.brand_items set status = 'finished', scheduled_for = null where id = p_item;
  return true;
end;
$$;

-- Takes a platform's account off a brand, with every post there that is not out or going out. A video that is out
-- everywhere else is then done. Returns the account, or null when the brand had none on that platform.
create function public.unlink_brand_account(p_brand uuid, p_platform text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid;
  item uuid;
begin
  delete from public.brand_accounts where brand_id = p_brand and platform = p_platform returning social_account_id into account;
  if not found then
    return null;
  end if;
  -- The item first, as everything that touches both does. In one order, so two of these cannot deadlock.
  for item in
    select i.id from public.brand_items i
     where i.brand_id = p_brand and i.status = 'scheduled'
       and exists (select 1 from public.brand_item_posts p where p.item_id = i.id and p.platform = p_platform)
     order by i.id
       for update of i
  loop
    delete from public.brand_item_posts where item_id = item and platform = p_platform and status not in ('posting', 'posted');
    perform private.settle_brand_item(item);
  end loop;
  return account;
end;
$$;

-- Makes an account the one a brand posts to on its platform. What was still to go out as the account before it goes out
-- as this one. Returns the account it replaced, or null.
create function public.link_brand_account(p_brand uuid, p_account uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  on_platform text;
  before uuid;
begin
  select a.platform into on_platform
    from public.social_accounts a
    join public.brands b on b.workspace_id = a.workspace_id
   where a.id = p_account and b.id = p_brand;
  if not found then
    raise exception 'that account is not in the workspace of this brand';
  end if;
  select social_account_id into before from public.brand_accounts where brand_id = p_brand and platform = on_platform for update;
  if before = p_account then
    return null;
  end if;
  insert into public.brand_accounts (brand_id, platform, social_account_id) values (p_brand, on_platform, p_account)
  on conflict (brand_id, platform) do update set social_account_id = excluded.social_account_id;
  -- An upload to the other account cannot be carried on as this one.
  update public.brand_item_posts
     set social_account_id = p_account, publish_token = null, attempts = 0
   where brand_id = p_brand and platform = on_platform and status in ('scheduled', 'needs_attention', 'failed');
  return before;
end;
$$;

-- Takes one post in one atomic step: it is `scheduled`, or it is `posting` but has been quiet since p_stale_before (the
-- run that held it died). Counts the attempt. Returns nothing when someone else has it, so two schedulers can never
-- both post the same video.
create function public.claim_brand_post(p_post uuid, p_stale_before timestamptz)
returns setof public.brand_item_posts
language sql
security definer
set search_path = ''
as $$
  update public.brand_item_posts
     set status = 'posting', attempts = attempts + 1
   where id = p_post
     and (status = 'scheduled' or (status = 'posting' and updated_at < p_stale_before))
  returning *;
$$;

-- Writes down a post that is on the platform. One step, and safe to run again (a post already written down is returned).
create function public.record_brand_post(
  p_post        uuid,
  p_render      uuid,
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
  item uuid;
  bp public.brand_item_posts;
  made uuid;
begin
  -- The item first, as everything that touches both does, so two platforms finishing at once cannot deadlock.
  select item_id into item from public.brand_item_posts where id = p_post;
  if not found then
    raise exception 'no such post';
  end if;
  perform 1 from public.brand_items where id = item for update;
  select * into bp from public.brand_item_posts where id = p_post for update;
  if bp.post_id is not null then
    return bp.post_id;
  end if;

  insert into public.posts (render_id, social_account_id, platform, external_id, is_trial, posted_at)
  values (p_render, bp.social_account_id, bp.platform, p_external_id, p_is_trial, p_posted_at)
  returning id into made;

  update public.brand_item_posts
     set status = 'posted', post_id = made, posted_at = p_posted_at, publish_token = null, note = null
   where id = p_post;
  update public.brand_items
     set post_id = coalesce(post_id, made), posted_at = coalesce(posted_at, p_posted_at)
   where id = item;
  perform private.settle_brand_item(item);
  return made;
end;
$$;

revoke all on function private.settle_brand_item(uuid) from public, anon, authenticated;
revoke all on function public.schedule_brand_item(uuid, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.unschedule_brand_item(uuid) from public, anon, authenticated;
revoke all on function private.remember_half_sent() from public, anon, authenticated;
revoke all on function private.resume_half_sent() from public, anon, authenticated;
revoke all on function public.link_brand_account(uuid, uuid) from public, anon, authenticated;
revoke all on function public.unlink_brand_account(uuid, text) from public, anon, authenticated;
revoke all on function public.claim_brand_post(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.record_brand_post(uuid, uuid, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.schedule_brand_item(uuid, timestamptz, jsonb) to service_role;
grant execute on function public.unschedule_brand_item(uuid) to service_role;
grant execute on function public.link_brand_account(uuid, uuid) to service_role;
grant execute on function public.unlink_brand_account(uuid, text) to service_role;
grant execute on function public.claim_brand_post(uuid, timestamptz) to service_role;
grant execute on function public.record_brand_post(uuid, uuid, text, boolean, timestamptz) to service_role;

-- -------------------------------------------------------------- who reads --
alter table public.brand_accounts enable row level security;
alter table public.brand_item_posts enable row level security;
revoke all on public.brand_accounts, public.brand_item_posts from anon, authenticated;
grant select on public.brand_accounts to authenticated;
-- Every column but publish_token.
grant select (id, item_id, brand_id, platform, social_account_id, status, options, attempts, note, post_id, posted_at, created_at, updated_at)
  on public.brand_item_posts to authenticated;

create policy "Members read the brand's accounts"
  on public.brand_accounts for select to authenticated
  using (private.can_access_brand(brand_id));

create policy "Members read where videos go"
  on public.brand_item_posts for select to authenticated
  using (private.can_access_brand(brand_id));

alter publication supabase_realtime add table public.brand_item_posts;
