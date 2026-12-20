/**
 * Part of every shot clip's cache key. Bump it whenever a change to the renderer can change how any shot LOOKS
 * (the engine, the Lantern Pro layout or camera, the captions): old clips are then rendered again.
 */
export const RENDERER_VERSION = "lantern-pro-2";

/** The same for paper pop-up alone (src/paper): bump it when only that style looks different. */
export const PAPER_LOOK_VERSION = "paper-3d-3";
