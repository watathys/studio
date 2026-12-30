-- The drawing library: every place, person and object drawn for a video, so the next video can use it again.
-- `shared` drawings are general ones (a dentist, a warehouse) that any company's video may use. The rest show one
-- company's own look (its shop front, product, uniform) and are only ever offered to that company, or, when it has
-- several brands, to that brand. Only the plan step touches this table, with the service role: nothing is granted to
-- browsers.
create table public.drawings (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  brand_id     uuid references public.brands (id) on delete cascade,
  project_id   uuid references public.projects (id) on delete set null,
  kind         text not null check (kind in ('place', 'object', 'person')),
  slug         text not null check (char_length(slug) between 1 and 80),
  description  text not null check (char_length(description) between 1 and 240),
  drawing      jsonb not null check (jsonb_typeof(drawing) = 'object'),
  shared       boolean not null default false,
  uses         integer not null default 1 check (uses >= 0),
  -- a hash of the drawing: the same one is kept once
  fingerprint  text not null check (char_length(fingerprint) = 64),
  created_at   timestamptz not null default now(),
  unique (workspace_id, fingerprint)
);

create index drawings_words_idx on public.drawings using gin (to_tsvector('english', description));
create index drawings_shared_idx on public.drawings (kind, uses desc) where shared;

alter table public.drawings enable row level security;
revoke all on public.drawings from anon, authenticated;

-- What one company's next video may use, the best `p_limit` of each kind: its own first, then what shares most words
-- with the script, then what is used most.
create function public.find_drawings(p_workspace uuid, p_brand uuid, p_words text, p_limit integer default 60)
returns table (id uuid, kind text, description text, own boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select replace(plainto_tsquery('english', p_words)::text, '&', '|')::tsquery as words
  ), ranked as (
    select d.id, d.kind, d.description, d.workspace_id = p_workspace as own,
           row_number() over (
             partition by d.kind
             order by d.workspace_id = p_workspace desc, ts_rank(to_tsvector('english', d.description), q.words) desc, d.uses desc, d.created_at desc
           ) as place
      from public.drawings d cross join q
     where d.shared
        or (d.workspace_id = p_workspace and (d.brand_id is null or d.brand_id = p_brand))
  )
  select r.id, r.kind, r.description, r.own from ranked r where r.place <= p_limit order by r.kind, r.place
$$;

create function public.count_drawing_uses(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.drawings set uses = uses + 1 where id = any (p_ids)
$$;

revoke all on function public.find_drawings(uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.find_drawings(uuid, uuid, text, integer) to service_role;
revoke all on function public.count_drawing_uses(uuid[]) from public, anon, authenticated;
grant execute on function public.count_drawing_uses(uuid[]) to service_role;
