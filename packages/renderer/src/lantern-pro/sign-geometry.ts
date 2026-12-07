// Pure numbers for hanging a sign (kept out of world.ts so tests can import them without WebGL or canvas).
/** Thickness of the box that backs a sign. */
export const SIGN_BACK_DEPTH = 0.05;
/**
 * Where a pane sits in front of the box that backs it, from the box centre. The engine's fix: a pane must clear its
 * backing box's front face (depth / 2) so the two never z-fight and the text is never swallowed by the box.
 */
export const panePlacement = (backingDepth: number) => backingDepth / 2 + 0.012;
