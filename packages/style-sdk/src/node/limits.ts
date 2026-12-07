/** Hard limits on an uploaded pack. The same numbers apply to `lore-style pack` on the creator's machine. */
export const PACK_LIMITS = {
  /** Files in the zip. */
  files: 400,
  /** One file, uncompressed. */
  fileBytes: 12 * 1024 * 1024,
  /** All files, uncompressed (declared sizes are checked before anything is inflated). */
  totalBytes: 60 * 1024 * 1024,
  /** The built bundle (code plus inlined images and fonts). */
  bundleBytes: 25 * 1024 * 1024,
  /** Path length. */
  pathChars: 200,
} as const;

/** File types a pack may contain. Everything else is refused. */
export const ALLOWED_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".md", ".txt",
  ".png", ".jpg", ".jpeg", ".webp", ".svg",
  ".woff2", ".woff", ".ttf", ".otf",
]);
export const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"]);
export const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

/** Folders `lore-style pack` leaves out (and the checker ignores if they are there). */
export const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "out", ".turbo", ".next", ".lore-style", "coverage"]);

/**
 * Packages a pack may import. The sandbox has no network, so these are all it has: the runtime the render itself
 * uses. `@lore/style-sdk` and `@lore/shared` are ours.
 */
export const ALLOWED_IMPORTS = [
  "react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime",
  "remotion", "@lore/style-sdk", "@lore/shared",
  // Only for 3D styles, and only where installed (the starter is 2D).
  "three", "@react-three/fiber", "@remotion/three",
] as const;

export const isAllowedImport = (spec: string) => ALLOWED_IMPORTS.some((a) => spec === a || spec.startsWith(`${a}/`));

/** `package.json` dependencies a pack may list (tools for the creator's own machine are fine; nothing else ships). */
export const isAllowedDependency = (name: string) =>
  isAllowedImport(name) || name === "typescript" || name === "vitest" || name === "tsx" || name.startsWith("@types/") || name === "@remotion/cli" || name === "@remotion/bundler" || name === "@remotion/renderer";
