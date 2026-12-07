-- Live progress in the browser: renders and jobs stream over Supabase Realtime.
-- Realtime respects the select policies above, so users only receive events
-- for projects in their workspaces.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;  -- already exists on hosted Supabase
  end if;
end;
$$;

alter publication supabase_realtime add table public.renders, public.jobs;
