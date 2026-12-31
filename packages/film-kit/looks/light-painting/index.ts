// Light painting: a night photograph with the shutter open. Everything alive is woven of thousands of threads of warm light; the
// world round it is dark, and shows only where that light falls.
import { clamp01 } from '../core/util';
import { line } from '../flat/pen';
import { written, writtenAt } from '../flat/strokes';
import type { LightStyle } from './light';
export * from './light';
export * from './weave';
export * from './skins';
export * from './nature';
export * from './people';
export * from './creatures';
export * from './things';

const WORDS_Y = 1462;
export const LOOK: LightStyle = {
  slug: 'light-painting', hold: 1, perCaption: 3, captions: false,
  letter(c, w) {
    const fit = writtenAt(w.text, 540, WORDS_Y, 74), at = fit.width > 900 ? writtenAt(w.text, 540, WORDS_Y, (74 * 900) / fit.width) : fit, pen = written(at.strokes, clamp01(w.since / Math.max(0.14, Math.min(0.45, w.long)))), a = clamp01(w.left / 0.12), pass = (color: string, wide: number, k: number) => { c.save(); c.globalAlpha = a * k; for (const s of pen) if (s.length > 1) line(c, s, color, wide); c.restore(); };
    c.save(); c.shadowColor = '#000'; c.shadowBlur = 34; pass('#000000', 34, 0.75); pass('#000000', 20, 0.6); c.restore(); pass('#ff9b3d', 15, 0.55); pass('#fff3da', 8, 1);
  },
};
