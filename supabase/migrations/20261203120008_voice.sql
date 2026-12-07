-- Voice step: which ElevenLabs voice a project uses, and a private bucket for the audio.

alter table public.projects
  add column voice_id text check (voice_id is null or char_length(voice_id) between 10 and 64);

-- Private bucket, files at <project_id>/<run_id>/<part>.wav. No storage policies on purpose:
-- only the service role (the voice step) writes it, and the web app hands out short-lived
-- signed URLs after checking project access with RLS.
insert into storage.buckets (id, name, public)
values ('voice', 'voice', false)
on conflict (id) do nothing;
