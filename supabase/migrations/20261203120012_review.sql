-- Review page: a note is either a pin on a frame or a whole-shot note ("Remake this shot"),
-- and "Apply notes" is a job (`revise`) the pipeline can run.

alter table public.revision_notes
  add column kind text not null default 'pin' check (kind in ('pin', 'shot'));

alter table public.jobs drop constraint jobs_type_check;
alter table public.jobs
  add constraint jobs_type_check
  check (type in ('script', 'voice', 'plan', 'sound', 'render', 'qa', 'notify', 'post', 'revise'));
