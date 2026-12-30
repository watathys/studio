-- What a video is for, and film of the client's website that later videos can use again.
--   brand_items.purpose  picked before the ideas are written; it decides whether a video needs the website at all
--   brand_logins         the demo login a client gave us. Atonom holds the username and password; this is only its number
--   site_clips           film of the website, one stretch per row, cut out of what Atonom's browser recorded

alter table public.brand_items
  add column purpose text check (purpose in ('new_customers', 'views', 'ad', 'launch', 'how_it_works', 'whats_new'));

-- ------------------------------------------------------------ brand_logins --
create table public.brand_logins (
  brand_id   uuid primary key references public.brands (id) on delete cascade,
  login_id   text not null check (login_id ~ '^[A-Za-z0-9_-]{1,100}$'),
  login_url  text not null check (char_length(login_url) between 1 and 500),
  status     text not null default 'pending' check (status in ('pending', 'validated', 'failed', 'needs_person')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.brand_logins enable row level security;
-- The server shows the status; browsers never read or write this table.
revoke all on public.brand_logins from anon, authenticated;

-- -------------------------------------------------------------- site_clips --
create table public.site_clips (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands (id) on delete cascade,
  -- the video it was filmed for
  project_id  uuid references public.projects (id) on delete set null,
  description text not null check (char_length(description) between 1 and 300),
  -- the page it starts on
  page_path   text not null check (page_path like '/%' and char_length(page_path) <= 300),
  signed_in   boolean not null default false,
  -- inside the `site-clips` bucket
  video_path  text not null,
  poster_path text not null,
  width       integer not null check (width > 0),
  height      integer not null check (height > 0),
  seconds     numeric not null check (seconds > 0),
  -- where the pointer went and what was typed, so our own pointer and zooms can follow
  events      jsonb not null default '[]'::jsonb check (jsonb_typeof(events) = 'array'),
  uses        integer not null default 0 check (uses >= 0),
  -- taken out of the brand's assets: not offered to new videos, but videos already made with it can still be rendered
  removed_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index site_clips_brand_idx on public.site_clips (brand_id, created_at desc);
alter table public.site_clips enable row level security;
revoke all on public.site_clips from anon, authenticated;

create function public.count_site_clip_uses(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.site_clips set uses = uses + 1 where id = any (p_ids)
$$;
revoke all on function public.count_site_clip_uses(uuid[]) from public, anon, authenticated;
grant execute on function public.count_site_clip_uses(uuid[]) to service_role;

insert into storage.buckets (id, name, public)
values ('site-clips', 'site-clips', false)
on conflict (id) do nothing;
