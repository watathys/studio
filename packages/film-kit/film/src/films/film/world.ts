// SAMPLE: two small places, to show how one is built. Replace them with your own.
import * as THREE from 'three';
import { Book, C2, chair, mug, pen, paper, Phone, liveTex, SCR } from '../../engine/props';
import { paint } from '../../engine/paint';
import { box, bulbString, Ctx, floor, group, jars, openWorld, pendant, picture, places, pottedPlant, rug, std, V, wallpaper, walls, windowAt, windowTex, wood } from '../../engine/set';

/** every place, and which ones are outside */
export const P = places(['kitchen', 'street'], ['street']);
export const TABLE = 0.76;

function kitchen(ctx: Ctx) {
  const g = group(ctx, 'kitchen'), top = wood('#c89058', 33), cab = std('#3f8078', 0.6);
  floor(g, 8, 8, paint('boards', { base: '#b98a5c', seed: 31, grime: 0 }), 0, 1);
  walls(g, wallpaper('#e0a860', '#cf9148', 7, 'leaf'), { panel: paint('boards', { base: '#2c6a86', seed: 32, grime: 0 }) });
  windowAt(g, windowTex('morning', 8), 0.95, 0.95, -0.6, 1.9, -2.3, 1.1, '#fbf2dc', '#d8543a');
  box(1.6, 0.88, 0.6, cab, g, 1.6, 0.44, -1.95); box(1.66, 0.05, 0.66, top, g, 1.6, 0.905, -1.95); jars(g, 1.0, 0.93, -2.0, 1.1);
  box(1.3, 0.04, 0.24, top, g, 1.6, 1.62, -2.16); jars(g, 1.05, 1.64, -2.16, 1.0);
  picture(g, 0.4, 0.5, (c, W, H) => { c.fillStyle = '#f4ead6'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8543a'; c.beginPath(); c.arc(W / 2, H / 2, W * 0.3, 0, 7); c.fill(); }, 0.35, 2.0, -2.3, '#6a4228', 0.04);
  rug(g, 0, 0.9, 2.6, 1.6, 3, '#c8543a', '#e8b860');
  // the table with a front panel, so legs under it never have to be drawn
  box(1.9, 0.05, 0.85, top, g, 0, TABLE - 0.025, 0.1); box(1.8, 0.6, 0.04, cab, g, 0, 0.42, 0.46);
  chair(g, -0.45, -0.72, '#8a5a38', 1.12); mug(g, 0.35, TABLE, 0.2, '#f6b82a'); pottedPlant(g, -2.0, -1.8, 1.1);
  pendant(g, -0.4, 3.3, -0.3, 0.8, '#d8543a');
  // lamps: place, colour, strength 4 to 9, x, y, z, reach. The first where you see one, one for the faces, one for the back
  ctx.light('kitchen', '#ffd9a0', 8, -0.4, 2.2, 0.4, 7); ctx.light('kitchen', '#ffe8cc', 6, 0.6, 1.9, 2.4, 7); ctx.light('kitchen', '#8aa8ff', 4, 1.6, 2.2, -1.2, 4);
}

function street(ctx: Ctx) {
  const g = group(ctx, 'street');
  floor(g, 40, 12, paint('cobbles', { base: '#6a7088', seed: 5 }), 0, 1);
  box(12, 5, 0.4, paint('brick', { base: '#a85a48', seed: 6 }), g, 0, 2.5, -2.4);
  for (const x of [-1.8, 0.2, 2.2]) windowAt(g, windowTex('night', 3), 0.8, 1.1, x, 2.6, -2.2, 1.0, '#f3ead6');
  box(1.0, 2.0, 0.1, std('#2f6f6a', 0.6), g, 0.9, 1.0, -2.14);
  bulbString(g, V(-4, 3.6, -1.4), V(4, 3.4, -1.4), 18, 0.35, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 0.9) }));
  ctx.light('street', '#ffc27a', 9, -0.6, 2.8, 0.2, 9); ctx.light('street', '#ffd9a0', 6, 0.8, 2.0, 2.2, 7);
}

/** what the phone shows. k: how far, 0 to 1 */
const screen = (c: C2, k: number) => {
  c.fillStyle = '#f2e8d4'; c.fillRect(0, 0, SCR.w, SCR.h);
  c.fillStyle = '#24407e'; c.fillRect(0, 0, SCR.w, 170); pen(c, 'Notes', 40, 120, 90, '#ffffff');
  c.fillStyle = '#2f7a4a'; c.fillRect(40, 240, (SCR.w - 80) * k, 60);
};

export function buildWorld(scene: THREE.Scene) {
  const ctx = openWorld(scene, P);
  kitchen(ctx); street(ctx);
  const page = liveTex(600, 840, (c, k) => { paper(c, 600, 840); if (k > 0) pen(c, 'Hello', 100, 220, 110); });
  return { ...ctx, page, phone: new Phone(ctx.root, screen), book: new Book(ctx.root, '#c8402e', page.tex, page.tex, 'DIARY') };
}
export type Made = ReturnType<typeof buildWorld>;
/** every moving prop is away at the start of a shot */
export const rest = (w: Made) => { w.phone.g.visible = false; w.book.g.visible = false; };
