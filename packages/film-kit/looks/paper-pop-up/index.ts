// Paper pop-up: a tiny world of folded paper in a book on a desk, seen from above. A page turns and the next place folds itself up.
import type { BookStyle } from './book';
import { ellipse, fill, line } from '../flat/pen';
export * from './paper';
export * from './town';
export * from './sea';
export * from './people';

export const LOOK: BookStyle = {
  slug: 'paper-pop-up', hold: 1, captions: false, perCaption: 3,
  fonts: [['Fredoka', 'fredoka-latin-600-normal.woff2', '600']],
  // the words stand on a strip of card that folds up at the front
  letter(c, w, h, text) {
    c.fillStyle = '#fff6e2'; c.fillRect(0, 0, w, h); line(c, [[16, 14], [w - 16, 14], [w - 16, h - 14], [16, h - 14]], '#e4573d', 5, { closed: true, dash: [18, 12] }); for (const x of [40, w - 40]) fill(c, ellipse(x, h / 2, 9, 9), '#e4573d');
    c.fillStyle = '#26324f'; c.textAlign = 'center'; c.textBaseline = 'middle'; let size = h * 0.56; c.font = `600 ${size}px Fredoka`; const fit = (w - 130) / c.measureText(text).width; if (fit < 1) { size *= fit; c.font = `600 ${size}px Fredoka`; } c.fillText(text, w / 2, h * 0.53);
  },
};
export { playBook, type BookFilm, type Eye, type Page } from './book';
