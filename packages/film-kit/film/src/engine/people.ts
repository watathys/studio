// How this look draws people. The cast's shapes, faces and acting (cast.ts, limbs.ts) are the same in every look; the look says
// whether they wear ink outlines, what their skin is, and what their arms, hands and eyes are.
import * as THREE from 'three';
import { LOOK } from '../look';

export interface PeopleLook {
  /** the darkest line colour: outlines, mouths, stick limbs */
  ink: string;
  /** round everything: in ink, in a deeper shade of the thing itself, or no line at all */
  outline: 'ink' | 'self' | 'none';
  /** line width, times the engine's own */
  line: number;
  /** 'stick': bare ink sticks. 'dressed': sleeves and trouser legs */
  limbs: 'stick' | 'dressed';
  /** a stick limb's width in the figure's pixels (18 = the engine's own) */
  stick: number;
  hand: 'ink' | 'skin' | 'glove';
  /** everybody's skin when their spec has none; null = the engine's paper white */
  skin: string | null;
  /** faces drawn light on dark skin (null = in ink) */
  features: string | null;
  shoe: string;
  shoeSize: number;
  /** head size, times each person's own */
  head: number;
  nose: boolean;
  eye: { kind: 'dot' | 'pie' | 'iris'; w: number; h: number };
}

/** The alpha a person, an animal or their limbs write in the normals: how a look knows the cast from the set. */
export const PERSON = '0.98';
export const PEOPLE: PeopleLook = LOOK.people;

type Dressed = { skin?: string; sleeve?: string; trousers?: string; body: string };
export const skinOf = (s: Pick<Dressed, 'skin'>): string => s.skin ?? PEOPLE.skin ?? '#fbf9f4';
export const sleeveOf = (s: Dressed): string => s.sleeve ?? mixed(s.body, '#1c1430', 0.1);
export const trousersOf = (s: Dressed): string => s.trousers ?? '#343a56';
const mixed = (a: string, b: string, k: number): string => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
/** the same colour in shade: self-coloured outlines */
export const shadeOf = (c: string): string => {
  const x = new THREE.Color(c), hsl = { h: 0, s: 0, l: 0 };
  x.getHSL(hsl, THREE.SRGBColorSpace);
  return `#${x.setHSL((hsl.h + 0.97) % 1, Math.min(0.62, hsl.s), hsl.l * 0.6, THREE.SRGBColorSpace).getHexString()}`;
};

const outlining = new WeakMap<CanvasRenderingContext2D, (color: string) => void>();
/** The next outline belongs to a shape of this colour (when it is not the shape filled last). */
export const outlineFor = (c: CanvasRenderingContext2D, color: string): void => outlining.get(c)?.(color);

const inFace = new WeakSet<CanvasRenderingContext2D>();
/** A canvas whose ink outlines follow the look. Everything drawn (people, animals, creatures) is drawn on one of these:
 *  stroke with PEOPLE.ink as usual, right after filling the shape. */
export function inked(c: CanvasRenderingContext2D): CanvasRenderingContext2D {
  if (PEOPLE.outline === 'ink' && PEOPLE.line === 1 && !PEOPLE.features) return c;
  let last = PEOPLE.ink;
  outlining.set(c, (color) => { last = color; });
  const fill = c.fill.bind(c) as (...a: unknown[]) => void, stroke = c.stroke.bind(c) as (...a: unknown[]) => void;
  c.fill = ((...a: unknown[]) => {
    const f = c.fillStyle;
    if (typeof f === 'string' && f.startsWith('#') && c.globalAlpha > 0.9 && c.globalCompositeOperation === 'source-over') last = f;
    c.fillStyle = swapped(c, f);
    fill(...a);
    c.fillStyle = f;
  }) as typeof c.fill;
  c.stroke = ((...a: unknown[]) => {
    if (c.strokeStyle !== PEOPLE.ink || inFace.has(c)) {
      const s = c.strokeStyle;
      c.strokeStyle = swapped(c, s);
      stroke(...a);
      c.strokeStyle = s;
      return undefined;
    }
    if (PEOPLE.outline === 'none') return undefined;
    const w = c.lineWidth;
    if (PEOPLE.outline === 'self') c.strokeStyle = shadeOf(last);
    c.lineWidth = w * PEOPLE.line;
    stroke(...a);
    c.lineWidth = w;
    c.strokeStyle = PEOPLE.ink;
    return undefined;
  }) as typeof c.stroke;
  return c;
}
/** Draw a face: here a line is a mouth or a brow, never an outline, so it stays in the look's line colour. */
export function featuresOf(c: CanvasRenderingContext2D, draw: () => void): void {
  inFace.add(c);
  draw();
  inFace.delete(c);
}
/** On a dark face ink and white change places. */
const INSIDE_MOUTH = ['#4a1a20', '#e07a78'];
const swapped = (c: CanvasRenderingContext2D, style: string | CanvasGradient | CanvasPattern) => {
  if (!PEOPLE.features || !inFace.has(c) || typeof style !== 'string') return style;
  // an open mouth is one plain light shape: never a pale ring round a dark one
  if (style === PEOPLE.ink || INSIDE_MOUTH.includes(style)) return PEOPLE.features;
  return style === '#ffffff' || style === '#fbf8ee' ? PEOPLE.ink : style;
};
