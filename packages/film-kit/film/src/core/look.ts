// What the player needs to know of any look, whether its films are built in 3D (engine/) or drawn flat (flat/).
import type { CaptionStyle } from '../types';

/** [family, file in public/fonts, weight, style] */
export type LookFont = readonly [string, string, string, string?];

export interface LookBase {
  slug: string;
  /** frames each drawing is held, at 30 a second: 1 = smooth, 2 = on twos */
  hold: number;
  /** false: this look letters its own captions inside the picture */
  fonts?: readonly LookFont[];
  captions?: false | Partial<CaptionStyle>;
}
