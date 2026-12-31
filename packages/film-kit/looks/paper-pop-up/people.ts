// Tiny people of folded paper: a coat folded down the middle, a round head, arms of a paper strip. They do not walk, they are
// walked: tilted from side to side with a hop, the way a child moves a paper doll.
import type * as THREE from 'three';
import * as T from 'three';
import { ellipse, fill, line, type P } from '../flat/pen';
import { cut, glue, oval, PAPER } from './paper';

export interface Folk { coat?: string; hair?: string; skin?: string; style?: 'short' | 'long' | 'bun' | 'bald' | 'hat'; dress?: boolean; mood?: 'glad' | 'oh' | 'flat' | 'asleep'; beard?: boolean; scarf?: string }
/** h centimetres high; its feet are at (0, 0, 0). Children: 'armL' and 'armR' turn on their shoulders */
export function folk(h: number, o: Folk = {}): THREE.Group {
  const g = new T.Group(), { coat = PAPER.red, hair = '#5a3626', skin = '#f7cda6', style = 'short', mood = 'glad' } = o, k = h / 10;
  for (const s of [-1, 1]) { const leg = cut([[-0.42 * k, 0], [0.42 * k, 0], [0.42 * k, 2.4 * k], [-0.42 * k, 2.4 * k]], { paper: PAPER.ink }); leg.position.set(s * 0.8 * k, 0, 0); g.add(leg); }
  const wide = o.dress ? 2.9 : 2.1, body = cut([[-wide * k, 2 * k], [wide * k, 2 * k], [1.25 * k, 6.5 * k], [-1.25 * k, 6.5 * k]], { paper: coat, fold: 0, bend: 0.55, print: (c, w, hh, u) => { for (let i = 0; i < 3; i++) fill(c, ellipse(w / 2 + u * k * 0.45, hh * (0.24 + i * 0.22), u * k * 0.2, u * k * 0.2), '#fff6e2'); line(c, [[0, hh - u * k * 0.3], [w, hh - u * k * 0.3]], 'rgba(255,246,226,0.75)', u * k * 0.22); } }); body.position.z = 0.5 * k; g.add(body);
  for (const s of [-1, 1]) { const a = new T.Group(); a.name = s < 0 ? 'armL' : 'armR'; a.position.set(s * 1.25 * k, 6 * k, 0.3 * k); a.rotation.z = s * 0.35; glue(a, cut([[-0.4 * k, -3.2 * k], [0.4 * k, -3.2 * k], [0.4 * k, 0.2 * k], [-0.4 * k, 0.2 * k]], { paper: coat }), 0, 0, 0); glue(a, cut(oval(0.52 * k, 0.52 * k, 14), { paper: skin }), 0, -3.4 * k, 0.03); g.add(a); }
  if (o.scarf) glue(g, cut([[-1.5 * k, 5.9 * k], [1.5 * k, 5.9 * k], [1.4 * k, 6.9 * k], [-1.4 * k, 6.9 * k]], { paper: o.scarf }), 0, 0, 0.62 * k);
  const R = 2.05 * k, head = new T.Group(); head.name = 'head'; head.position.set(0, 8.1 * k, 0.45 * k); g.add(head); const back = (pts: P[]) => glue(head, cut(pts, { paper: hair }), 0, 0, -0.08);
  if (style === 'long') back([[-R * 1.15, -R * 1.5], [R * 1.15, -R * 1.5], [R * 1.12, 0], [R * 0.7, R * 1.05], [-R * 0.7, R * 1.05], [-R * 1.12, 0]]); if (style === 'bun') back(oval(R * 0.55, R * 0.5).map(([x, y]) => [x, y + R * 1.25] as P));
  glue(head, cut(oval(R, R), { paper: skin, print: (c, w, hh) => {
    const r = w / 2; for (const s of [-1, 1]) { if (mood === 'asleep') line(c, [[r + s * r * 0.36 - r * 0.14, hh * 0.52], [r + s * r * 0.36, hh * 0.56], [r + s * r * 0.36 + r * 0.14, hh * 0.52]], '#26324f', r * 0.09, { round: true }); else fill(c, ellipse(r + s * r * 0.36, hh * 0.52, r * 0.1, r * 0.13), '#26324f'); fill(c, ellipse(r + s * r * 0.6, hh * 0.65, r * 0.17, r * 0.12), 'rgba(230,90,70,0.5)'); }
    if (mood === 'oh') fill(c, ellipse(r, hh * 0.71, r * 0.12, r * 0.15), '#a13a2c'); else if (mood === 'flat') line(c, [[r - r * 0.16, hh * 0.7], [r + r * 0.16, hh * 0.7]], '#a13a2c', r * 0.09); else line(c, [[r - r * 0.24, hh * 0.66], [r, hh * 0.74], [r + r * 0.24, hh * 0.66]], '#a13a2c', r * 0.09, { round: true });
  } }), 0, 0, 0);
  if (o.beard) glue(head, cut([[-R * 0.95, -R * 0.2], [-R * 0.5, -R * 0.3], [R * 0.5, -R * 0.3], [R * 0.95, -R * 0.2], [R * 0.6, -R * 1.2], [0, -R * 1.6], [-R * 0.6, -R * 1.2]], { paper: hair }), 0, 0, 0.05);
  if (style !== 'bald' && style !== 'hat') { const top: P[] = Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (-0.02 + (i / 20) * 1.04); return [Math.cos(a) * R * 1.09, Math.sin(a) * R * 1.09] as P; }); glue(head, cut([...top, [-R * 0.55, R * 0.42], [R * 0.1, R * 0.62], [R * 0.75, R * 0.3]], { paper: hair }), 0, 0, 0.055); }
  if (style === 'hat') { glue(head, cut([[-R * 1.5, R * 0.36], [R * 1.5, R * 0.36], [R * 1.5, R * 0.62], [-R * 1.5, R * 0.62]], { paper: hair }), 0, 0, 0.07); glue(head, cut([[-R * 0.9, R * 0.5], [R * 0.9, R * 0.5], [R * 0.74, R * 1.6], [-R * 0.74, R * 1.6]], { paper: hair }), 0, 0, 0.05); }
  return g;
}
/** walked by a hand: `way` is the distance in steps. Put it on the doll's own group every frame */
export function walked(o: THREE.Object3D, way: number, h: number): void { o.rotation.z = 0.15 * Math.sin(way * Math.PI); o.position.y = Math.abs(Math.sin(way * Math.PI)) * h * 0.09; const l = o.getObjectByName('armL'), r = o.getObjectByName('armR'); if (l && r) { l.rotation.z = -0.35 - 0.3 * Math.sin(way * Math.PI); r.rotation.z = 0.35 - 0.3 * Math.sin(way * Math.PI); } }
export function wave(o: THREE.Object3D, t: number): void { const r = o.getObjectByName('armR'); if (r) r.rotation.z = 2.55 + 0.3 * Math.sin(t * 13); }
export function cheer(o: THREE.Object3D, t: number): void { const r = o.getObjectByName('armR'), l = o.getObjectByName('armL'); if (r) r.rotation.z = 2.6 + 0.15 * Math.sin(t * 14); if (l) l.rotation.z = -2.6 - 0.15 * Math.sin(t * 14); }
