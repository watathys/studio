"""Lore Studio render workers on Modal: they start when there is work and stop when there is not.

  modal secret create lore-render SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SUPABASE_ANON_KEY=...
  modal deploy deploy/modal/render_worker.py        # run from the repository root

How it works
  * `poll` runs every minute (a Modal schedule, so it keeps running with your laptop closed). It asks Supabase how
    many render/qa jobs are queued and starts that many workers, up to MAX_WORKERS of each kind.
  * A worker is the same Docker image as workers/render (Chrome + ffmpeg), started with --exit-when-idle, so it
    claims jobs from the `jobs` table with claim_job (FOR UPDATE SKIP LOCKED) until the queue is empty, then exits
    and you stop paying.
  * 3D styles (Lantern Pro) go to `gpu_worker` (an L4 GPU, Dockerfile.gpu); 2D styles go to `cpu_worker`.

NOT TESTED against a live Modal account (it was written without one). Modal's API moves: if `modal deploy`
complains about an argument name, check https://modal.com/docs/reference and adjust, the logic stays the same.
"""

import json
import os
import subprocess
import urllib.request

import modal

MAX_WORKERS = int(os.environ.get("LORE_MAX_WORKERS", "4"))
IDLE_EXIT_S = int(os.environ.get("LORE_IDLE_EXIT_S", "90"))
WORKER_DIR = "/app/workers/render"

app = modal.App("lore-render")
secrets = [modal.Secret.from_name("lore-render")]

# The images are built from the repository's own Dockerfiles. `add_python` lets Modal's runtime live next to Node.
cpu_image = modal.Image.from_dockerfile("workers/render/Dockerfile", context_dir=".", add_python="3.12")
gpu_image = modal.Image.from_dockerfile("workers/render/Dockerfile.gpu", context_dir=".", add_python="3.12")


def _run_worker(extra: list[str]) -> None:
    """Runs the Node worker until it has been idle for IDLE_EXIT_S seconds."""
    name = f"modal-{os.environ.get('MODAL_TASK_ID', 'local')}"
    subprocess.run(
        ["npx", "tsx", "src/index.ts", "--exit-when-idle", str(IDLE_EXIT_S), "--worker-id", name, *extra],
        cwd=WORKER_DIR,
        check=True,
    )


@app.function(image=cpu_image, secrets=secrets, cpu=8, memory=16384, timeout=3 * 3600, max_containers=MAX_WORKERS)
def cpu_worker() -> None:
    _run_worker(["--style-kinds", "2d", "--gl", "swangle", "--concurrency", "6"])


@app.function(image=gpu_image, secrets=secrets, gpu="L4", cpu=8, memory=24576, timeout=3 * 3600, max_containers=MAX_WORKERS)
def gpu_worker() -> None:
    _run_worker(["--style-kinds", "3d", "--gl", "angle-egl", "--concurrency", "4"])


def _queued(style_kind: str) -> int:
    """How many render/qa jobs of this style kind are waiting (a missing style_kind counts as 3d, like claim_job)."""
    base = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    kind_filter = "or=(payload->>style_kind.eq.3d,payload->>style_kind.is.null)" if style_kind == "3d" else "payload->>style_kind=eq.2d"
    query = f"select=id&status=eq.queued&type=in.(render,qa)&{kind_filter}&limit={MAX_WORKERS}"
    request = urllib.request.Request(
        f"{base}/rest/v1/jobs?{query}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        return len(json.loads(response.read()))


@app.function(image=modal.Image.debian_slim(), secrets=secrets, schedule=modal.Period(minutes=1))
def poll() -> None:
    """Starts a worker for each queued job, up to the cap. Workers that are already running count against the cap."""
    for kind, worker in (("2d", cpu_worker), ("3d", gpu_worker)):
        waiting = _queued(kind)
        if waiting:
            # max_containers on the worker functions is the hard cap; extra calls wait their turn.
            for _ in range(min(waiting, MAX_WORKERS)):
                worker.spawn()
            print(f"{waiting} {kind} job(s) waiting: started up to {min(waiting, MAX_WORKERS)} worker(s)")
