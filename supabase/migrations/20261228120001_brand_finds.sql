-- The hidden list of what the research team in Atonom found for a brand: complaints from its audience that a video
-- idea may grow out of. Ideas can use the list but do not have to, and old finds are not used any more.

create table public.brand_finds (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands (id) on delete cascade,
  -- what happened, in one plain sentence
  about      text not null check (char_length(about) between 1 and 500),
  -- their own words. Never from YouTube or X: neither lets us keep them
  quote      text not null check (char_length(quote) between 1 and 1000),
  url        text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  -- not used after this
  keep_until timestamptz not null,
  -- when an idea grew out of it, so it is not used twice
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (brand_id, url, quote)
);
create index brand_finds_brand_idx on public.brand_finds (brand_id, created_at desc);

-- Only our own jobs read and write this. Nobody sees the list in the app.
alter table public.brand_finds enable row level security;
revoke all on public.brand_finds from anon, authenticated;
