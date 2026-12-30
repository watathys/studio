/**
 * Part of every shot clip's cache key. Bump it whenever a change to the renderer can change how any shot LOOKS
 * (the engine, the Lantern Pro layout or camera, the captions): old clips are then rendered again.
 */
export const RENDERER_VERSION = "lantern-pro-5";

/** The same for paper pop-up alone (src/paper): bump it when only that style looks different. */
export const PAPER_LOOK_VERSION = "paper-3d-3";

/** The same for film of a website over a shot (src/footage): only the shots that have it are drawn again. */
export const FOOTAGE_LOOK_VERSION = "footage-1";

/** The same for spec ads alone (src/spec-ad). */
export const SPEC_AD_LOOK_VERSION = "spec-ad-7";

/** Spec ads are drawn at twice the rate their shot list counts in: fast moves look smooth, and all times stay as they are. */
export const SPEC_AD_FPS = 60;
