-- The script team: a new kind of brand job, `script`. The Atonom employees research and write one script from the
-- brand's approved brief, and every fact in it is checked. The script and what it is based on are kept in the job's
-- `result`; the subject and the results of earlier videos in its `payload`. Nothing else in the database changes.
alter table public.brand_jobs drop constraint brand_jobs_kind_check;
alter table public.brand_jobs
  add constraint brand_jobs_kind_check
  check (kind in ('brief', 'calendar', 'week', 'report', 'script'));
