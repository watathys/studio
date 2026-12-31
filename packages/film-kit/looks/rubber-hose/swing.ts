// The band. Everything that lives dips on the beat; nothing may stand still.
export const BPM = 138;
export const beatAt = (t: number): number => (t * BPM) / 60;
/** 0 at the top of the bounce, 1 at the bottom; lag (in beats) lets a neighbour come a little later */
export const dip = (t: number, lag = 0): number => { const u = beatAt(t) - lag, f = u - Math.floor(u); return (1 - Math.cos(f * Math.PI * 2)) / 2; };
/** -1 to 1, one swing in two beats: hips, heads, arms */
export const sway = (t: number, lag = 0): number => Math.sin((beatAt(t) - lag) * Math.PI);
