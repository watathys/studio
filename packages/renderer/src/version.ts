/**
 * Part of every shot clip's cache key. Bump it whenever a change to the renderer can change how any shot LOOKS
 * (the engine, the Lantern Pro layout or camera, the captions): old clips are then rendered again.
 */
export const RENDERER_VERSION = "lantern-pro-2";
