-- "Apply notes" saves a new shot list version and says what changed in it (shown next to the version on the review page).
-- Written only by the service role (the `revise` task); members read it with the rest of the row.

alter table public.shot_lists
  add column changes jsonb check (changes is null or jsonb_typeof(changes) = 'object');
