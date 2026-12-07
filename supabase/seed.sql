-- Optional sample styles so the landing gallery is not empty.
-- creator_id is null, so they show as "by Lore Studio".
-- Set preview_url to a real looping clip (mp4/webm) when you have one.
insert into public.styles (slug, name, kind, status) values
  ('paper-cut-noir',  'Paper-Cut Noir',  '2d', 'live'),
  ('warm-claymation', 'Warm Claymation', '3d', 'live'),
  ('ink-and-neon',    'Ink & Neon',      '2d', 'live'),
  ('storybook-oil',   'Storybook Oil',   '2d', 'live')
on conflict (slug) do nothing;
