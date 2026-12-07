import { createRequire } from "node:module";
import { bundle } from "@remotion/bundler";

const require = createRequire(import.meta.url);

/** Bundling takes a while, so one bundle serves every job of this process (stills and clips share it). */
let serveUrl: Promise<string> | undefined;
export const getServeUrl = (): Promise<string> =>
  (serveUrl ??= bundle({ entryPoint: require.resolve("@lore/renderer/entry"), onProgress: () => undefined }).catch((e) => {
    serveUrl = undefined;
    throw e;
  }));

/** Chrome's GL backend: `angle` on a Mac, `swangle` (software) in plain Docker, `angle-egl`/`egl` on a GPU. */
export const glBackend = () => (process.env.RENDER_GL || "angle") as "angle" | "swangle" | "angle-egl" | "egl" | "vulkan" | "swiftshader";

/** How to start Chrome. `RENDER_CHROME_PATH` picks a Chrome you installed (the old engine worker used the system Chrome). */
export const browserOptions = () => {
  const executable = process.env.RENDER_CHROME_PATH;
  return {
    chromiumOptions: { gl: glBackend() },
    ...(executable ? { browserExecutable: executable } : { chromeMode: "headless-shell" as const }),
  };
};
