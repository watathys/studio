// The people are turned wood: dolls without legs that rock, bow and hop. All they have is a face, a scarf and a painted apron.
import { at, curve, ellipse, fill, inside, line, type C2, type P } from '../flat/pen';
import { comma, dots, F, flower, ring, sprig } from './paint';

export interface Doll {
  coat: string;
  scarf?: string;
  apron?: string;
  hair?: string;
  /** a man: a cap and a moustache instead of the scarf */
  man?: boolean;
  /** radians: it rocks on its round foot */
  rock?: number;
  /** px it hops, and how flat it lands (1 is still) */
  hop?: number;
  squash?: number;
  eyes?: 'open' | 'shut' | 'cross' | 'wide';
  mouth?: 'smile' | 'o' | 'flat' | 'grim';
  look?: number;
  holds?: 'flower' | 'pan' | 'pillow' | 'egg' | null;
}
/** (x, y) is where it touches the ground, h its height */
export function doll(c: C2, x: number, y: number, h: number, o: Doll): void {
  const { rock = 0, hop = 0, squash = 1, scarf = F.red, apron = F.cream } = o, w = h * 0.27;
  at(c, x + Math.sin(rock) * h * 0.1, y - hop, { rot: rock, sx: squash, sy: 1 / squash }, () => {
    const body: P[] = [[-w * 0.66, 0], [-w * 0.98, -h * 0.16], [-w * 1.02, -h * 0.34], [-w * 0.72, -h * 0.54], [-w * 0.6, -h * 0.62], [-w * 0.68, -h * 0.78], [-w * 0.46, -h * 0.94], [0, -h], [w * 0.46, -h * 0.94], [w * 0.68, -h * 0.78], [w * 0.6, -h * 0.62], [w * 0.72, -h * 0.54], [w * 1.02, -h * 0.34], [w * 0.98, -h * 0.16], [w * 0.66, 0]], path = curve(body, true);
    fill(c, path, o.coat);
    inside(c, path, () => {
      fill(c, ellipse(0, -h * 0.25, w * 0.68, h * 0.27), apron); ring(c, 0, -h * 0.25, w * 0.6, h * 0.24, 26, h * 0.007, F.red);
      sprig(c, [[0, -h * 0.03], [w * 0.05, -h * 0.13], [0, -h * 0.22]], { leaf: h * 0.09, w: h * 0.013, pairs: 2, color: F.leaf, vein: apron }); flower(c, 0, -h * 0.3, h * 0.105, { kind: 'rose', colors: [F.red, F.gold, F.cream] });
      for (let i = 0; i < 9; i++) comma(c, [[-w + i * w * 0.25, -h * 0.045], [-w + i * w * 0.25, -h * 0.005]], h * 0.024, F.gold);
      if (!o.man) { fill(c, [[-w * 0.8, -h * 0.5], [0, -h * 0.44], [w * 0.8, -h * 0.5], [w * 0.9, -h * 1.05], [-w * 0.9, -h * 1.05]], scarf); dots(c, ellipse(0, -h * 0.76, w * 0.61, h * 0.2, 0, 20), h * 0.008, F.cream); for (const s of [-1, 1]) fill(c, [[0, -h * 0.55], [s * w * 0.4, -h * 0.5], [s * w * 0.3, -h * 0.42]], scarf); }
      else { fill(c, [[-w * 0.8, -h * 0.56], [0, -h * 0.5], [w * 0.8, -h * 0.56], [w * 0.9, -h * 1.05], [-w * 0.9, -h * 1.05]], F.skin); dots(c, [[0, -h * 0.47], [0, -h * 0.42]], h * 0.012, F.gold); }
      const fy = -h * 0.755; if (!o.man) fill(c, ellipse(0, fy, w * 0.5, h * 0.145), F.skin);
      const hair = o.hair ?? '#7a3d1f'; if (!o.man) for (const s of [-1, 1]) fill(c, [[0, fy - h * 0.145], [s * w * 0.32, fy - h * 0.115], [s * w * 0.49, fy - h * 0.01], [s * w * 0.3, fy - h * 0.05]], hair, true);
      else { fill(c, [[-w * 0.8, fy - h * 0.09], [w * 0.8, fy - h * 0.09], [w * 0.8, -h * 1.05], [-w * 0.8, -h * 1.05]], F.sea); fill(c, [[-w * 0.66, fy - h * 0.1], [w * 0.66, fy - h * 0.1], [w * 0.68, fy - h * 0.066], [-w * 0.68, fy - h * 0.066]], F.gold); for (const s of [-1, 1]) comma(c, [[0, fy + h * 0.055], [s * w * 0.24, fy + h * 0.05], [s * w * 0.46, fy + h * 0.022]], h * 0.034, hair); }
      const e = o.eyes ?? 'open';
      for (const s of [-1, 1]) {
        const ex = s * w * 0.2, ey = fy + h * 0.004;
        if (e === 'shut') line(c, [[ex - w * 0.09, ey], [ex, ey + h * 0.012], [ex + w * 0.09, ey]], F.deep, h * 0.009, { round: true });
        else { if (e === 'wide') dots(c, [[ex, ey]], h * 0.026, F.cream); dots(c, [[ex + (o.look ?? 0) * w * 0.05, ey]], h * 0.0135, F.deep); }
        line(c, [[ex - s * w * 0.08, ey - h * (e === 'cross' ? 0.02 : 0.034)], [ex + s * w * 0.12, ey - h * (e === 'cross' ? 0.042 : 0.03)]], hair, h * 0.008); if (!o.man) dots(c, [[s * w * 0.32, fy + h * 0.05]], h * 0.021, F.rose);
      }
      const my = fy + h * 0.077; if (o.mouth === 'o') fill(c, ellipse(0, my, w * 0.07, h * 0.017), F.rust); else if (o.mouth === 'grim' || o.mouth === 'flat') line(c, [[-w * 0.1, my + (o.mouth === 'grim' ? h * 0.006 : 0)], [0, my - (o.mouth === 'grim' ? h * 0.004 : 0)], [w * 0.1, my + (o.mouth === 'grim' ? h * 0.006 : 0)]], F.rust, h * 0.009, { round: true }); else fill(c, [[-w * 0.13, my - h * 0.007], [0, my], [w * 0.13, my - h * 0.007], [0, my + h * 0.018]], F.red, true);
    });
    // short painted arms
    for (const s of [-1, 1]) { const a: P[] = [[s * w * 0.74, -h * 0.5], [s * w * 0.86, -h * 0.4], [s * w * 0.52, -h * 0.33]]; line(c, a, o.coat, h * 0.072, { round: true }); line(c, [[s * w * 0.6, -h * 0.342], [s * w * 0.5, -h * 0.328]], F.cream, h * 0.06); dots(c, [[s * w * 0.42, -h * 0.324]], h * 0.03, F.skin); }
    if (o.holds === 'flower') { line(c, [[0, -h * 0.31], [0, -h * 0.47]], F.leaf, h * 0.012); flower(c, 0, -h * 0.48, h * 0.07, { colors: [F.gold, F.red, F.cream] }); }
    if (o.holds === 'egg') fill(c, ellipse(0, -h * 0.35, h * 0.042, h * 0.055), F.cream);
    if (o.holds === 'pillow') { fill(c, curve([[-w * 0.7, -h * 0.44], [w * 0.7, -h * 0.44], [w * 0.62, -h * 0.35], [w * 0.7, -h * 0.26], [-w * 0.7, -h * 0.26], [-w * 0.62, -h * 0.35]], true), F.cream); dots(c, ellipse(0, -h * 0.35, w * 0.5, h * 0.06, 0, 14), h * 0.008, F.red); }
  });
}
