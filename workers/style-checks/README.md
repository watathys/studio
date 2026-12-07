# Style checker

Takes the style packs creators upload at `/creators`, checks them, and sends them to the review queue.

```
pnpm --filter @lore/worker-style-checks start        # reads ../../.env.local
docker build -f workers/style-checks/Dockerfile.sandbox -t lore-style-sandbox .   # once, and after changing the SDK
```

## What it does with a submission

1. **On the host, without running anything**: download the zip, refuse zip bombs / path escapes / disallowed files from the
   zip headers, read `lore-style.json`, run the static code scan (`eval`, network, Node built-ins, remote URLs,
   `Math.random`, ...), check the manifest's slug and kind against the style the creator uploaded to, scan file names
   and text for brand names. Any error here ends the check: **the pack's code never runs**.
2. **In the sandbox** (`lore-style check` inside Docker): bundle with esbuild (only the pack's own files, react, remotion
   and the SDK can be imported), load the pack, check its catalog and guide, render the 3 sample ShotLists in Chrome.
3. **Back on the host**, treating the sandbox's `result.json` as untrusted: parsed with a strict schema; every file it
   names must be a real file inside the output folder (no links out); frame sizes and hashes are measured again, and the
   frames are judged again (blank, all identical, too few). Then the frames and the pack's reference frames go to the
   logo scan (`@lore/ai`, Claude vision, zod-validated and retried like every call); a confident logo fails the check.
4. Results are saved to `style_checks`, the built pack, frames and preview to the private `style-submissions` bucket, and
   the submission goes to `in_review` (or `failed`, with the failing checks saying why).

A problem with the checker itself (Docker down, storage error) puts the submission back in the queue, and fails it after 2
tries. A checker that stops answering is recovered by `claim_style_submission` after 15 minutes.

## The sandbox

`src/sandbox.ts` starts the container with `--network none --read-only --cap-drop ALL --security-opt no-new-privileges`,
a non-root user, `--memory` (and swap) / `--cpus` / `--pids-limit`, the pack read-only at `/input`, one writable
`/output`, a RAM-backed `/tmp`, and **no environment from the worker**. The args are unit-tested
(`__tests__/sandbox.test.ts`). The container is the only thing between creators' code and your machine: keep Docker
patched, run the checker on a machine that holds no secrets other than its own service key, and keep the image small.

`STYLE_SANDBOX=none` runs the check as a child process with a scrubbed environment instead. It is for development, and the
worker refuses to start with it in production unless `STYLE_SANDBOX_ALLOW_UNSAFE` is set.

| Variable | Default | |
| --- | --- | --- |
| `STYLE_SANDBOX` | `docker` | `docker` or `none` |
| `STYLE_SANDBOX_IMAGE` | `lore-style-sandbox` | |
| `STYLE_SANDBOX_MEMORY` | `4g` | |
| `STYLE_SANDBOX_CPUS` | `2` | |
| `STYLE_SANDBOX_TIMEOUT_S` | `600` | the container is killed after this |
| `STYLE_CHECKS_WORKER_ID` | host-pid | |
| `RENDER_CHROME_PATH` | | Chrome for `STYLE_SANDBOX=none` |
| `ANTHROPIC_API_KEY` | | without it the logo scan is off and the reviewer looks by eye |

## Tests

`pnpm test` runs everything but the last test, which needs Chrome: `RENDER_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm test`
runs the real starter style through the whole pipeline (`STYLE_SANDBOX=none`). **The Docker path has not been run end to
end** (no Docker on the machine this was built on): do `docker build ...` and push a pack through it once before relying on it.
