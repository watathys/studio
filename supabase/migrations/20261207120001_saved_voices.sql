-- "Your voices": the voices a person saved from the voice step, one list per person.
--
-- Who writes what: a person reads, adds and removes only their own rows (RLS below). `listing` is the voice as the
-- picker showed it (name, tags, sample clip), so the list renders without asking ElevenLabs again.

create table public.saved_voices (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  voice_id        text not null check (char_length(voice_id) between 10 and 64),
  -- Set for Voice Library voices: ElevenLabs needs it to add the voice to the account when it is first used.
  public_owner_id text check (public_owner_id is null or char_length(public_owner_id) <= 128),
  name            text not null check (char_length(name) between 1 and 100),
  listing         jsonb not null default '{}'::jsonb check (jsonb_typeof(listing) = 'object'),
  created_at      timestamptz not null default now(),
  primary key (user_id, voice_id)
);

create index saved_voices_user_idx on public.saved_voices (user_id, created_at desc);

alter table public.saved_voices enable row level security;

revoke all on public.saved_voices from anon, authenticated;
grant select, insert, delete on public.saved_voices to authenticated;

create policy "Read own saved voices"
  on public.saved_voices for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Save a voice for yourself"
  on public.saved_voices for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Remove your own saved voices"
  on public.saved_voices for delete
  to authenticated
  using (user_id = (select auth.uid()));
