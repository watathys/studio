# Handoff, 2026-12-23

Repo `/Users/thys/studiod`, branch `brand-mode-research-and-redesign`. Everything is **uncommitted**; the user has not asked for a commit or push.

## What the user asked for
1. Reuse drawings (characters, places, objects) between videos and between companies; draw only what is missing ("generate the caveman character but reuse the dentist character").
2. Camera and speed follow the topic in every style, not just the calm styles.
3. Import the new styles (Folk art, Light painting).
4. All of it on the local site, so they can test it.

Standing preferences: pictures must literally match the words; every client gets scenes made for their script; 3D styles work like the 2D ones; calm topics need calm video. Short, plain answers.

## Done
- **Pace** (calm / steady / lively) comes from the script: `packages/shared/pace.ts`, renderer `flat/`, `style-short/`, `paper/`. Lively styles drop flashes, speed lines and tilts when the topic is not lively (`FlatPlan.tamed`, `softChanges`).
- **Drawing library**: casting step `packages/ai/src/planner/cast-world.ts`, designer `design-world.ts`, `harvest` in `plan-shot-list.ts`, `packages/shared/library.ts`, database side `apps/web/trigger/plan/library.ts`.
- **New characters** with their own hair, beard, furs, armor, cape (`wear`): `packages/renderer/src/flat/wear.ts`. Stills looked at in all 12 styles.
- **Folk art and Light painting** are `live` in the database.
- Privacy rule I added and told the user about (they have not commented on it): only general drawings are shared; a company's own storefront, product, uniform or anything naming it stays private.

## Not done
- **The `drawings` table is NOT in the live database** (checked: PGRST205). SQL: `supabase/migrations/20261223120001_drawing_library.sql`. I asked the user whether to add it to the live `studiod` database; **they have not answered**. Until it exists, videos work, but everything is drawn new and nothing is saved.
  - Supabase project `studiod`, ref `wtyszvmyhujvmaqnndpw`. Earlier migrations were pasted in by the user, so the migration history may be incomplete: `supabase db push` could replay old ones. Run only this one file. `supabase` was not on PATH in my last shell.
- **No real script has gone through the AI casting and designer steps**; only tests with fake AI replies. It uses Anthropic credits. The first video made on the site is the real test: check scenes, reuse and speed.
- Old type errors in the revise code (`packages/ai/src/revise/`, `apps/web/trigger/revise/store.ts`, review workspace) were there before this work.
- Ideas mentioned, not requested: show scenes before rendering, draw from client photos, save redraws from review notes to the library.

## Last test results
shared 409, ai 329, render worker 216 (4 skipped) passed. Renderer passed in two parts: `flat.test.ts` 280 and the rest 228. Running all suites at once can cause time-outs; the render worker suite takes about 2 minutes.

## Running it
- pnpm is not on PATH: `npx -y pnpm@10.34.9 ...`
- Site: `lore-web` in `.claude/launch.json`, port 3100. Also needs the Trigger.dev jobs (`trigger:dev`) and the render worker (`npx -y pnpm@10.34.9 worker`). All three were running from the old chat's app panels and may stop when it closes: check before starting a second copy.
- The built-in browser was at the login page.

## Another session's work in this same folder
Not from this chat: `comparison/`, `packages/renderer/src/clay-test/`, `packages/ai/fact-check*`, `clients/atonom.ts`, `clients/europepmc.ts`, `apps/web/scripts/team-script.mts`, `supabase/migrations/20261223130001_script_team.sql`, `packages/brand/src/supabase/script-store.ts`, and edits to `.env.example`, `package.json`, `packages/shared/env.ts`. I left these alone.

## More detail
- Memory: `~/.claude/projects/-Users-thys-studiod/memory/`
- Full transcript of the old chat: `~/.claude/projects/-Users-thys-studiod/9dd5a26e-c5c3-4735-bc02-1d0208095efd.jsonl` (large; search it, don't read it whole)
