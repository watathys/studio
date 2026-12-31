// The sample: the room where every unsent letter goes.
import { clamp01, easeInOutSine, lerp, noise1, remap, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { line } from '../../flat/pen';
import { walk } from '../../flat/rig';
import { talk } from '../../flat/talk';
import { bulb, chair, cone, desk, doorway, drift, farWall, floor, letter, LOOK, person, see, shelves, snowOfLetters, stairs, thrown, type Eye, type Lamp, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['There is a room', 0.3, 1.2], ['where every unsent letter goes.', 1.3, 3], ['Someone reads them all.', 4.1, 5.6], ['Tonight,', 6.7, 7.2], ['one of them is yours.', 7.4, 8.9]]);
const flick = (t: number) => 0.96 + 0.04 * noise1(t * 11, 4);

const shots: FlatShot<Plate>[] = [
  { id: 'archive', a: 0, b: 3.6, draw({ room: r, air: a, shade: s }, t, q) {
    const go = easeInOutSine(remap(q, -1.4, 4.4)), e: Eye = { at: [lerp(0.5, 0, go), lerp(6.6, 2.5, go), 0], tilt: lerp(-0.29, -0.07, go), zoom: 1150 }, l: Lamp = { at: [0, 3.1, 8.6], reach: 5.2, power: 1.5 * flick(t) };
    shelves(r, e, { ...l, reach: 9 }, { side: 0, at: 21, from: -4.5, to: 4.5, high: 30 });
    floor(r, e, l, { x0: -4, x1: 4, z0: 1, z1: 21 }); for (const side of [-1, 1] as const) shelves(r, e, l, { side, at: side * 3.9, from: 2, to: 21, high: 26 });
    drift(r, e, l, -2.4, 9.6, 1.5, 120); drift(r, e, l, 2.5, 7.4, 1.4, 110, 5); drift(r, e, l, 2.2, 12, 1.4, 80, 9);
    const top = see(e, [0, 30, 8.6]), b = see(e, l.at); line(s, [top.p, b.p], '#05060b', 3); cone(a, e, l, 0, 1.9, 0.62 * flick(t)); bulb(a, e, l, 0.09);
    snowOfLetters(r, e, l, t + 3, { n: 80, r: 3.4, z: 9.5 }); desk(s, e, 0.25, 0, 8.6, 1.5); chair(s, e, -0.55, 0, 8.6, 1);
    letter(s, e, { ...l, power: 3 }, [0.3, 0.8, 8.5], 0.2, 0.14, '#fff4d8', 0.9);
    person(r, s, e, l, [-0.5, 0, 8.6], 1.62, { face: 1, lean: 0.24, nod: 0.36, front: [0.24, -0.2], back: [0.2, -0.24], crouch: 0.0 }, { sits: true, rim: 0.95 });
    letter(s, e, { ...l, power: 2.4 }, [lerp(-0.9, -1.1, q / 3), lerp(4.9, 2.2, q / 3.6), 4.2], t * 1.3, 0.17); letter(s, e, { ...l, power: 2 }, [1.25, lerp(6.6, 3.4, q / 3.6), 4.6], t * 1.1 + 2, 0.17);
  } },
  { id: 'reads', a: 3.6, b: 6.5, enter: { time: 0.9 }, draw({ room: r, air: a, shade: s }, t, q) {
    const e: Eye = { at: [lerp(-0.25, 0.2, easeInOutSine(q / 3)), 1.35, 0], tilt: -0.09, zoom: 1200 }, l: Lamp = { at: [0.75, 1.24, 4.1], reach: 2.9, power: 1.5 * flick(t) };
    farWall(r, e, { ...l, reach: 5.4 }, { z: 6.4, block: 1.1, high: 9, color: '#a39c90' }); floor(r, e, l, { x0: -5, x1: 5, z0: 0.7, z1: 6.4, tile: 0.8 });
    // what the letter says stands on the wall: two people who meet
    const k = smoothstep(0.7, 1.9, q), w = see(e, [0.95, 0.1, 6.38]), meet = easeInOutSine(remap(q, 0.9, 2.5)), H = 4.3 * w.s;
    if (k > 0) { thrown(r, { x: w.p[0] - lerp(420, 100, meet), y: w.p[1], h: H, face: 1, lean: 0.06 + 0.08 * meet, nod: 0.12 * meet, front: [lerp(0.1, 0.2, meet), lerp(-0.36, -0.04, meet)], back: [0.12, -0.2 * meet - 0.2] }, { hat: true }, 0.62 * k); thrown(r, { x: w.p[0] + lerp(300, 112, meet), y: w.p[1], h: H * 0.92, face: -1, lean: 0.06 + 0.1 * meet, nod: 0.1, front: [lerp(0.1, 0.19, meet), lerp(-0.36, 0.02, meet)], back: [0.14, -0.1] }, { coat: 'dress', hair: 'long' }, 0.62 * k); }
    desk(s, e, 0.55, 0, 4.1, 1.7); chair(s, e, -0.5, 0, 4.1, 1); const p = see(e, [0.75, 0.76, 4.1]), b = see(e, l.at); line(s, [p.p, [b.p[0], b.p[1] + 16]], '#05060b', 9); bulb(a, e, l, 0.075); cone(a, e, l, 0.76, 0.5, 0.35);
    const j = person(r, s, e, l, [-0.45, 0, 4.1], 1.62, { face: 1, lean: 0.2, nod: 0.3 - 0.12 * k, front: [0.25, -0.1 + 0.008 * Math.sin(t * 2)], back: [0.2, -0.14] }, { sits: true, rim: 1 }); const h = j.haF; s.save(); s.translate(h[0] + 30, h[1] - 26); s.rotate(0.16); s.fillStyle = '#ffe9bf'; s.fillRect(-26, -46, 60, 84); s.restore(); void clamp01;
  } },
  { id: 'yours', a: 6.5, b: 10, enter: { time: 0.9 }, draw({ room: r, air: a, shade: s }, t, q) {
    const go = easeInOutSine(remap(q, 0, 4.2)), e: Eye = { at: [lerp(-0.7, 0, go), lerp(1.5, 2.3, go), lerp(1.2, 0.4, go)], tilt: 0.03, zoom: 1150 }, open = smoothstep(0.9, 3, q), l: Lamp = { at: [0, 8.6, 15.6], reach: 5 + 5 * open, power: 0.5 + 1.2 * open, color: '#ffd9a0' };
    farWall(r, e, l, { z: 17, high: 26, block: 1.6, color: '#8790a3' }); floor(r, e, l, { x0: -8, x1: 8, z0: 1, z1: 17 }); stairs(r, e, l, { x: 0, z: 7.4, w: 5.4, n: 26 }); doorway(r, a, e, { x: 0, y: 4.94, z: 16.9, w: 2.1, h: 4.6, open });
    const hand: Lamp = { at: [0.42, 1.1, 6.3], reach: 1.4, power: 1, color: '#fff0c8' }, u = clamp01(q / 3.4), z = 6.4 + 0.5 * u; snowOfLetters(r, e, l, t, { n: 30, r: 5, z: 11, high: 18 });
    const j = person(r, s, e, { ...l, at: [0.001, 8, 16] }, [0, 0, z], 1.66, { face: 1, nod: -0.18 * open, ...(q < 1.4 ? walk(q * 0.7, { stride: 0.09, lift: 0.03, swing: 0.03, arm: 0.36 }) : {}), front: [0.2, -0.13] }, { rim: 0.35 + 0.65 * open });
    s.save(); s.translate(j.haF[0] + 6, j.haF[1] - 8); s.fillStyle = '#fff1cd'; s.fillRect(-9, -20, 26, 32); s.restore(); a.fillStyle = 'rgba(255,226,170,0.7)'; a.beginPath(); a.arc(j.haF[0] + 8, j.haF[1] - 10, 24, 0, 7); a.fill(); void hand;
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
