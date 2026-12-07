# Render worker, CPU build (2D styles and anything without a GPU).
#   docker build -f workers/render/Dockerfile -t lore-render .
#   docker run --rm --env-file .env.local -e RENDER_GL=swangle lore-render --jobs 1
# Build from the repository root: the worker uses packages/shared, packages/ai and packages/renderer.
# Chrome draws 3D with the CPU here (SwiftShader/ANGLE), which works but is slow: use Dockerfile.gpu for 3D styles.
FROM node:22-bookworm-slim

# ffmpeg for joining clips and mixing, fonts for captions, and the libraries headless Chrome needs.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg ca-certificates fonts-liberation fonts-noto-color-emoji \
      libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 libxrandr2 libxkbcommon0 \
      libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 libxshmfence1 \
      libegl1 libgl1 libgles2 \
    && rm -rf /var/lib/apt/lists/*

ENV CI=true \
    RENDER_GL=swangle \
    RENDER_CACHE_DIR=/cache \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
RUN corepack enable && corepack prepare pnpm@10.34.9 --activate

WORKDIR /app
# Manifests first, so the install layer is cached until a dependency changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/ai/package.json packages/ai/package.json
COPY packages/renderer/package.json packages/renderer/package.json
COPY workers/render/package.json workers/render/package.json
RUN pnpm install --frozen-lockfile --filter "@lore/worker-render..."

COPY packages packages
COPY workers/render workers/render

# Download Chrome Headless Shell into the image now, not on the first job.
RUN cd workers/render && node --input-type=module -e "import('@remotion/renderer').then((m) => m.ensureBrowser({ chromeMode: 'headless-shell' }))"

VOLUME /cache
WORKDIR /app/workers/render
# Env comes from `--env-file` (Supabase keys, ElevenLabs/Anthropic are not needed by the worker for rendering).
# Flags after the image name go to the worker: `--jobs 2 --concurrency 4 --exit-when-idle 120`.
ENTRYPOINT ["npx", "tsx", "src/index.ts"]
