// The octopus shoe: the whole world, one scene, seven places 400 m apart. Every set faces +z (the camera looks towards -z).
import * as THREE from 'three';
import { canvasTexture, paint } from '../../engine/paint';
import { box, bulbString, Ctx, floor, group, ironLantern, jars, lantern, live, mesh, ORIGIN, pendant, pottedPlant, R, sign, std, text, V, World, bike } from './kit';
import { board, bowl, INK } from './props';
import { ballMat, bite, bubble, crowdCard, drawIdea, drawSandal, hoop, Octopus, shoe, shoeRow, trophy } from './octo';

type C2 = CanvasRenderingContext2D;
const JP = "'Hiragino Maru Gothic ProN', 'Hiragino Sans', sans-serif";
const RED = '#c8202e', CREAM = '#fff3d8', NAVY = '#1d2f6a';
const plate = (c: C2, W: number, H: number, bg: string, edge: string, k = 0.045) => {
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.strokeStyle = edge; c.lineWidth = Math.min(W, H) * k * 2; c.strokeRect(0, 0, W, H);
};
const group2 = (parent: THREE.Object3D) => { const g = new THREE.Group(); parent.add(g); return g; };
const SHOE_COLS = ['#f6d02a', '#f4efe4', '#2f62c8', '#d8302e', '#2f8a5a', '#f08a2a', '#8a4ab0', '#f4a0b8', '#3a3a48', '#5ab0d8'];
const shelfShoes = (x0: number, x1: number, y: number, z: number, step = 0.27, ry = 0.5, alongX = true) => {
  const l: { p: THREE.Vector3; ry: number; c: string }[] = [];
  for (let u = x0; u <= x1; u += step) l.push({ p: alongX ? V(u, y, z) : V(z, y, u), ry: ry + (R() - 0.5) * 0.12, c: SHOE_COLS[Math.floor(R() * SHOE_COLS.length)] });
  return l;
};

// ================================================================ shop: the sneaker store tonight, an octopus on the podium
function shop(ctx: Ctx) {
  const g = group(ctx, 'shop');
  floor(g, 9, 10, paint('wood', { base: '#b98a5a', seed: 11, grime: 0 }), 0, 0);
  box(9, 4.2, 0.2, paint('brick', { base: '#7a3430', seed: 12, grime: 0 }), g, 0, 2.1, -3.0);
  for (const s of [-1, 1]) box(0.2, 4.2, 10, paint('boards', { base: '#4a3630', seed: 13, grime: 0 }), g, s * 2.75, 2.1, 1);
  box(9, 0.2, 10, std('#33242a', 0.9), g, 0, 4.2, 1);
  const wood = paint('wood', { base: '#c89658', seed: 14, grime: 0 });
  const l: { p: THREE.Vector3; ry: number; c: string }[] = [];
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.7) });
  for (let r = 0; r < 5; r++) {
    const y = 0.42 + r * 0.46;
    box(5.2, 0.05, 0.42, wood, g, 0, y, -2.68);
    box(5.2, 0.015, 0.02, glow, g, 0, y - 0.04, -2.48, false);
    l.push(...shelfShoes(-2.4, 2.4, y + 0.026, -2.66, 0.3, 0.75));
    for (const s of [-1, 1]) {
      box(0.42, 0.05, 5, wood, g, s * 2.44, y, 0.1);
      l.push(...shelfShoes(-2.1, 2.4, y + 0.026, s * 2.42, 0.3, -s * 1.2, false));
    }
  }
  shoeRow(g, l, 0.92);
  board(g, 2.5, 0.72, (c, W, H) => { plate(c, W, H, '#f6d02a', INK, 0.05); text(c, 'Onitsuka Tiger', W / 2, H * 0.53, H * 0.46, INK, W * 0.88); }, 0, 3.18, -2.8, 0, 0.72, '#2a1a14');
  // the podium
  mesh(new THREE.CylinderGeometry(1.06, 1.12, 0.22, 48), std('#f4ead2', 0.6), g, 0, 0.11, -0.5);
  mesh(new THREE.CylinderGeometry(1.135, 1.135, 0.05, 48), std(RED, 0.5), g, 0, 0.05, -0.5);
  for (const [x, z] of [[-1.5, 0.6], [1.5, 0.6], [0, -1.7]]) { pendant(g, x, 4.1, z, 0.55, '#8a2a24'); ctx.light('shop', '#ffd2a0', z > 0 ? 9 : 7, x, 2.9, z + 0.3, 9); }
  ctx.light('shop', '#ffe6c8', 5, 0, 1.9, 3.0, 7);
  return { octoShop: new Octopus(g, ['#f6d02a', '#f6d02a', '#f4efe4', '#2f62c8', '#2f8a5a', '#d8302e', '#8a4ab0', '#f08a2a']) };
}

// ================================================================ ginza: the flagship tonight
function ginza(ctx: Ctx) {
  const g = group(ctx, 'ginza');
  floor(g, 40, 30, paint('asphalt', { seed: 21, grime: 0 }), 0, 4);
  floor(g, 24, 4.4, paint('slabs', { base: '#a8a0a8', seed: 22, grime: 0 }), 0, -2.4, 0.03);
  const wall = paint('stone', { base: '#5a5474', seed: 23, grime: 0 });
  box(7.2, 9, 0.5, wall, g, 0, 7.6, -5.0);
  for (const s of [-1, 1]) box(0.7, 3.2, 0.7, wall, g, s * 3.25, 1.6, -4.9);
  // lit windows full of shoes, a door in the middle
  const inside = ctx.glow('ginza', std('#ffe0b0', 0.6, 0, '#ffc47a', 0.5), 0.5);
  mesh(new THREE.PlaneGeometry(6.2, 3.2), inside, g, 0, 1.6, -6.0, false);
  floor(g, 6.2, 1.4, paint('wood', { base: '#c89658', seed: 24, grime: 0 }), 0, -5.35, 0.04);
  const wood = paint('wood', { base: '#c08a50', seed: 25, grime: 0 });
  const l: { p: THREE.Vector3; ry: number; c: string }[] = [];
  for (let r = 0; r < 5; r++) for (const s of [-1, 1]) { box(2.1, 0.05, 0.4, wood, g, s * 1.85, 0.5 + r * 0.5, -5.5); l.push(...shelfShoes(s * 1.85 - 0.9, s * 1.85 + 0.9, 0.526 + r * 0.5, -5.46, 0.33, 0.8)); }
  shoeRow(g, l, 1.1);
  box(1.3, 2.7, 0.08, std('#7a3430', 0.7), g, 0, 1.4, -5.7);
  box(1.0, 2.2, 0.05, std('#b86a3a', 0.6), g, 0, 1.2, -5.62);
  const fr = std('#e8b030', 0.35, 0.4);
  for (const x of [-2.92, -0.75, 0.75, 2.92]) box(0.08, 3.1, 0.12, fr, g, x, 1.57, -4.72);
  box(6, 0.1, 0.14, fr, g, 0, 3.1, -4.7);
  board(g, 5.0, 1.15, (c, W, H) => { plate(c, W, H, '#f6d02a', INK, 0.04); text(c, 'Onitsuka Tiger', W / 2, H * 0.54, H * 0.6, INK, W * 0.9); }, 0, 4.0, -4.6, 0, 0.72, '#2a1a14', 240);
  // a big shoe on the front of the building
  box(3.4, 2.3, 0.12, std('#2a2440', 0.7), g, 0, 6.1, -4.68);
  shoe(g, 0, 5.35, -4.35, 7.0, Math.PI / 2, { col: '#f6d02a', sole: '#fff6e4', fox: '#c8202e' });
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.8) });
  for (let i = 0; i <= 12; i++) for (const y of [4.95, 7.27]) mesh(new THREE.SphereGeometry(0.05, 8, 6), bulb, g, -1.7 + i * 0.283, y, -4.57, false);
  // the neighbours, their signs
  const face = (seed: number, warm: string, base: string) => canvasTexture(256, 512, (c) => { c.fillStyle = base; c.fillRect(0, 0, 256, 512); for (let y = 10; y < 500; y += 40) for (let x = 12; x < 240; x += 48) { const v = Math.abs((Math.sin(x * 12.9 + y * 78.2 + seed) * 43758.5) % 1); c.fillStyle = v < 0.6 ? warm : '#26305a'; c.fillRect(x, y, 34, 24); } });
  const tw = [face(1, '#ffd890', '#2a2c4c'), face(2, '#bcd8ff', '#22284a'), face(3, '#ffc070', '#3a2c44')].map((t) => ctx.glow('ginza', new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.5 }), 0.5));
  for (const [x, z, w, h, k] of [[-6.3, -5.4, 5, 11, 0], [6.3, -5.4, 5, 13, 1], [-5, -14, 6, 22, 2], [5, -15, 6, 26, 0], [0, -18, 5, 30, 1]]) mesh(new THREE.BoxGeometry(w, h, 4), tw[k], g, x, h / 2, z);
  const neon: [string, string][] = [['寿司', '#d8402a'], ['薬', '#2f8a5a'], ['ラーメン', '#d8802a'], ['時計', '#2f62c8']];
  neon.forEach(([w, col], i) => { const s = i % 2 ? 1 : -1, y = 3.4 + (i >> 1) * 2.4, x = s * (3.95 + (i >> 1) * 0.2), z = -3.4; box(0.8, 1.9, 0.16, std('#16161e', 0.5), g, x, y, z); sign(0.7, 1.8, (c, W, H) => { plate(c, W, H, col, '#fff2d0'); const ch = [...w]; ch.forEach((q, j) => text(c, q, W / 2, (H * (j + 0.6)) / (ch.length + 0.2), Math.min(W * 0.72, (H / ch.length) * 0.78), '#fff8e4', W * 0.86, 900, JP)); }, g, x, y, z + 0.095, 0, 200, 0.7); });
  bulbString(g, V(-5, 4.9, -1.6), V(5, 4.9, -1.6), 22, 0.5, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.8) }));
  for (const [x, y, z, k, c] of [[0, 3.2, -1.2, 10, '#ffcf90'], [-2.4, 2.5, 0.2, 8, '#ffb878'], [2.4, 2.5, 0.2, 8, '#ffb878'], [0, 6.2, -2.4, 14, '#ffe0a8'], [0, 2.6, -3.6, 3, '#ffd890'], [0, 2.6, 3, 5, '#ffd0a0']] as [number, number, number, number, string][]) ctx.light('ginza', c, k, x, y, z, 12);
}

// ================================================================ gym: a wooden school court
export const COURT = { podium: 4.7 };
function gym(ctx: Ctx) {
  const g = group(ctx, 'gym');
  floor(g, 18, 15, paint('wood', { base: '#c98f4c', seed: 31, grime: 0, rotate: true }), 0.8, 1.9);
  box(18, 0.2, 15, paint('boards', { base: '#5a4030', seed: 35, grime: 0 }), g, 0.8, 5.5, 1.9, false);
  const line = std('#f6ecd4', 0.7), red = std('#b8402e', 0.8);
  const strip = (w: number, d: number, x: number, z: number, m = line, y = 0.012) => { mesh(new THREE.PlaneGeometry(w, d), m, g, x, y, z, false).rotation.x = -Math.PI / 2; };
  strip(17, 0.07, 0.8, 1.7); strip(17, 0.07, 0.8, -3.2);
  for (const x of [-0.95, 0.95]) strip(0.07, 2.6, x, -1.85);
  strip(1.83, 0.07, 0, -0.52);
  strip(1.76, 2.6, 0, -1.87, red, 0.006);
  const ring = mesh(new THREE.RingGeometry(0.88, 0.95, 48, 1, Math.PI, Math.PI), line, g, 0, 0.013, -0.5, false); ring.rotation.x = -Math.PI / 2;
  const wall = paint('boards', { base: '#8a5a38', seed: 32, grime: 0 });
  box(18, 5.4, 0.2, wall, g, 0.8, 2.7, -5.3);
  box(18, 1.0, 0.1, paint('boards', { base: '#2f5a54', seed: 33, grime: 0 }), g, 0.8, 0.5, -5.14);
  box(18, 0.09, 0.14, std('#e8d8b0', 0.6), g, 0.8, 1.05, -5.12);
  for (const x of [-7.6, 9.4]) box(0.2, 5.4, 12, wall, g, x, 2.7, 0.4);
  // high windows, the night outside
  const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.24, 0.62) });
  for (let i = 0; i < 6; i++) { const x = -5.4 + i * 2.5; if (Math.abs(x) < 0.8) continue; mesh(new THREE.PlaneGeometry(1.5, 1.0), win, g, x, 3.95, -5.17, false); for (const [w, h, dx, dy] of [[1.62, 0.08, 0, 0.5], [1.62, 0.08, 0, -0.5], [0.08, 1.0, -0.77, 0], [0.08, 1.0, 0.77, 0], [0.05, 1.0, 0, 0]]) box(w, h, 0.08, std('#e8d8b0', 0.6), g, x + dx, 3.95 + dy, -5.12); }
  for (let i = 0; i < 5; i++) { const o = box(18, 0.24, 0.2, std('#5a3a26', 0.8), g, 0.8, 5.2, -4.2 + i * 1.8); o.castShadow = false; }
  hoop(g, 0, -3.7);
  // the stands: benches and a cheering crowd
  const bench = paint('wood', { base: '#a06a3a', seed: 34, grime: 0 });
  for (const [x, w] of [[-3.9, 5.4], [3.6, 4.6]] as [number, number][]) { box(w, 0.42, 0.5, bench, g, x, 0.21, -4.1); box(w, 0.8, 0.5, bench, g, x, 0.4, -4.65); }
  const crowd = [crowdCard(g, 5.2, 3, -3.9, 0.98, -3.95), crowdCard(g, 4.4, 9, 3.6, 0.98, -3.95)];
  // cloth banners on the wall
  for (const [x, a, b] of [[-3.7, 'HIGH SCHOOL', 'BASKETBALL'], [2.4, 'GO!', 'GO!']] as [number, string, string][]) board(g, x > 0 ? 1.3 : 2.1, 0.8, (c, W, H) => { plate(c, W, H, NAVY, '#e8c35a', 0.04); text(c, a, W / 2, H * 0.32, H * 0.32, CREAM, W * 0.86); text(c, b, W / 2, H * 0.7, H * 0.32, '#ffd34a', W * 0.86); }, x, 2.7, -5.0, 0, 0.72, '#e8c35a');
  // the winners' corner
  const P = COURT.podium;
  box(3.3, 0.24, 1.3, std(CREAM, 0.6), g, P, 0.12, -1.5);
  box(3.36, 0.07, 1.36, std(RED, 0.5), g, P, 0.04, -1.5);
  board(g, 2.7, 0.8, (c, W, H) => { plate(c, W, H, RED, '#ffd34a', 0.05); text(c, 'CHAMPIONS', W / 2, H * 0.54, H * 0.58, '#fff6dc', W * 0.88); }, P, 3.0, -2.35, 0, 0.72, '#7a141c');
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.5, 10), std('#e8c35a', 0.4, 0.4), g, P + s * 1.52, 1.75, -2.4); }
  const cup = trophy(g, P, 0.24, -0.75, 1.3);
  void cup;
  const ball = mesh(new THREE.SphereGeometry(0.125, 28, 20), ballMat(), g, 0, 0.125, 0);
  // the three shoes of the story: the prototype, and the pair that stays stuck
  const proto = shoe(g, 0, 0, 0, 1.45, 0, {});
  const stuck = [0, 1, 2, 3, 4, 5].map((i) => shoe(g, 0, 0, 0, 1.05, Math.PI / 2, { col: i < 2 ? '#d8302e' : i < 4 ? '#3a6ad0' : '#d8302e', sole: '#f4d9a8', cups: 1 }));
  const sandal = bubble(g, 1.0, drawSandal, 0, 2.5, -1);
  const conf = confetti(g, 130, P, 3.4, -2.0);
  for (const [x, z, k] of [[-3.4, 0.2, 10], [0, 0.4, 10], [3.4, 0.2, 9], [5.4, 0.6, 9], [-3.2, -2.0, 6], [1.9, -1.8, 6]] as [number, number, number][]) { if (z > 0) pendant(g, x, 5.1, z - 0.8, 0.9, '#2f5a54'); ctx.light('gym', '#ffd29a', k, x, 3.3, z, 10); }
  ctx.light('gym', '#ffe6c8', 5, 0.8, 2.0, 3.4, 9);
  const octo = new Octopus(g, ['#efe0bc', '#efe0bc', '#efe0bc', '#efe0bc', '#efe0bc', '#efe0bc', '#efe0bc', '#efe0bc']);
  return {
    octoGym: octo, ball, proto, stuck, sandal,
    cheer: (t: number, k: number) => crowd.forEach((c, i) => { c.position.y = 0.98 + k * 0.05 * Math.abs(Math.sin(t * 6 + i * 1.3)); c.rotation.z = 0.01 * Math.sin(t * 3 + i); }),
    confetti: conf,
  };
}
function confetti(g: THREE.Object3D, N: number, cx: number, w: number, z0: number) {
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: new THREE.Color(0.8, 0.8, 0.8) }), N);
  const cc = ['#ffd91f', '#ff5a5a', '#5ab0ff', '#6adc8a', '#ffffff'].map((c) => new THREE.Color(c));
  const seeds = Array.from({ length: N }, () => [cx + (R() - 0.5) * w, R() * 4, z0 + R() * 1.0, R() * 6]);
  seeds.forEach((_, i) => im.setColorAt(i, cc[i % 5]));
  im.frustumCulled = false;
  g.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  return (t: number | null) => {
    im.visible = t !== null;
    if (t === null) return;
    seeds.forEach(([x, y, z, a], i) => { m.compose(V(x + 0.12 * Math.sin(t * 2 + a), 4.2 - ((y + t * 0.9) % 4), z), q.setFromEuler(e.set(t * 3 + a, t * 2 + a, a)), V(1, 1, 1)); im.setMatrixAt(i, m); });
    im.instanceMatrix.needsUpdate = true;
  };
}

/** the little wooden shop of 1949: its front at z = 0, 4 m wide */
function littleShop(ctx: Ctx, g: THREE.Object3D, place: 'kobe' | 'hq', x: number, z: number) {
  const h = group2(g); h.position.set(x, 0, z);
  const wall = paint('boards', { base: '#7a4e32', seed: 41, grime: 0 });
  for (const s of [-1, 1]) box(0.9, 2.7, 0.2, wall, h, s * 1.55, 1.35, 0);
  box(4, 0.6, 0.22, wall, h, 0, 2.62, 0.0);
  for (const s of [-1, 1]) box(0.2, 2.9, 3, wall, h, s * 1.95, 1.45, -1.55);
  const beam = paint('wood', { base: '#4a2c1c', seed: 42, grime: 0 });
  for (const px of [-2.02, -1.08, 1.08, 2.02]) box(0.12, 2.9, 0.14, beam, h, px, 1.45, 0.1);
  const roof = paint('tiles', { base: '#3a4668', seed: 43, grime: 0 });
  const r1 = box(4.7, 0.12, 1.5, roof, h, 0, 3.12, 0.25); r1.rotation.x = 0.42;
  box(4.2, 1.5, 0.2, wall, h, 0, 4.1, -0.7);
  const wm = ctx.glow(place, std('#ffd89a', 0.5, 0, '#ffb45a', 0.75), 0.75);
  for (const s of [-1, 1]) { mesh(new THREE.PlaneGeometry(1.1, 0.85), wm, h, s * 1.05, 4.15, -0.585, false); for (let i = 0; i < 4; i++) box(0.035, 0.9, 0.03, beam, h, s * 1.05 - 0.5 + i * 0.335, 4.15, -0.56); box(1.2, 0.05, 0.04, beam, h, s * 1.05, 4.15, -0.555); }
  const r2 = box(4.9, 0.12, 2.2, roof, h, 0, 5.2, -0.95); r2.rotation.x = 0.42;
  // the open front: a glowing room, shelves of shoes, a split curtain
  mesh(new THREE.PlaneGeometry(2.1, 2.5), ctx.glow(place, std('#ffdca8', 0.6, 0, '#ffb864', 0.5), 0.5), h, 0, 1.25, -1.1, false);
  const l: { p: THREE.Vector3; ry: number; c: string }[] = [];
  for (let r = 0; r < 4; r++) { box(2.0, 0.04, 0.3, beam, h, 0, 0.5 + r * 0.45, -0.85); for (let i = 0; i < 6; i++) l.push({ p: V(-0.8 + i * 0.32, 0.522 + r * 0.45, -0.83), ry: 0.8, c: ['#6a4028', '#efe0bc', '#3a3030', '#a86a3a'][(i + r) % 4] }); }
  shoeRow(h, l, 0.95);
  for (let i = 0; i < 3; i++) box(0.66, 0.5, 0.02, std('#24407e', 0.9), h, -0.69 + i * 0.69, 2.1, 0.2);
  board(h, 2.3, 0.55, (c, W, H) => { plate(c, W, H, '#f0dcae', '#4a2c1c', 0.07); text(c, 'ONITSUKA SHOES', W / 2, H * 0.54, H * 0.52, INK, W * 0.88); }, 0, 2.66, 1.02, 0, 0.66, '#4a2c1c');
  for (const s of [-1, 1]) { lantern(h, s * 1.55, 2.15, 0.75, '#e8432a', '靴', 1); jars(h, s * 1.55 - 0.35, 0.62, 0.42, 0.75); box(0.9, 0.6, 0.45, beam, h, s * 1.55, 0.31, 0.42); }
  return h;
}

// ================================================================ kobe, 1949: a street above the harbour
function kobe(ctx: Ctx) {
  const g = group(ctx, 'kobe');
  floor(g, 40, 26, paint('cobbles', { seed: 44, grime: 0 }), 0, 6);
  const bay = canvasTexture(2048, 768, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, '#16297e'); gr.addColorStop(0.6, '#4a5ec0'); gr.addColorStop(1, '#2a3a8a'); c.fillStyle = gr; c.fillRect(0, 0, 2048, 768);
    c.fillStyle = '#f6f0d8'; c.beginPath(); c.arc(760, 130, 62, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; for (let i = 0; i < 160; i++) c.fillRect(R() * 2048, R() * 300, 3, 3);
    for (const [col, y0, a] of [['#33449c', 330, 90], ['#26347e', 400, 70]] as [string, number, number][]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 768); for (let x = 0; x <= 2048; x += 32) c.lineTo(x, y0 - a * Math.sin(x * 0.004 + a) - 24 * Math.sin(x * 0.013)); c.lineTo(2048, 768); c.fill(); }
    c.fillStyle = '#ffd080'; for (let i = 0; i < 260; i++) c.fillRect(R() * 2048, 390 + R() * 90, 5, 5);
    c.fillStyle = '#3a4eaa'; c.fillRect(0, 500, 2048, 268);
    c.fillStyle = 'rgba(255,240,190,0.55)'; for (let i = 0; i < 60; i++) c.fillRect(700 + (R() - 0.5) * 150, 508 + i * 4, 20 + R() * 60, 2);
    for (const [x, s] of [[1080, 1], [420, 0.8], [1640, 0.9]]) { c.save(); c.translate(x, 540); c.scale(s, s); c.fillStyle = '#141a3a'; c.beginPath(); c.moveTo(-150, -20); c.lineTo(150, -20); c.lineTo(120, 30); c.lineTo(-130, 30); c.fill(); c.fillStyle = '#e8dcc4'; c.fillRect(-70, -60, 120, 40); c.fillStyle = '#c8402e'; c.fillRect(-30, -110, 26, 52); c.fillRect(14, -110, 26, 52); c.fillStyle = '#ffd080'; for (let i = 0; i < 7; i++) c.fillRect(-60 + i * 16, -46, 8, 10); c.restore(); }
  });
  mesh(new THREE.PlaneGeometry(80, 30), new THREE.MeshBasicMaterial({ map: bay, fog: false, color: new THREE.Color(0.85, 0.85, 0.85) }), g, 0, 9.5, -34, false);
  littleShop(ctx, g, 'kobe', 0, -2.4);
  // the row of houses, with gaps
  const wall = [paint('boards', { base: '#5a3a2c', seed: 45, grime: 0 }), paint('plaster', { base: '#b89a7a', seed: 46, grime: 0 })];
  const roof = paint('tiles', { base: '#3a4668', seed: 43, grime: 0 });
  const wm = ctx.glow('kobe', std('#ffd89a', 0.5, 0, '#ffb45a', 0.8), 0.8);
  [[-4.6, 3.6, 0], [4.7, 3.4, 1], [-9, 4.4, 1], [9.2, 4.2, 0]].forEach(([x, h, k], i) => {
    box(3.8, h, 3.4, wall[k], g, x, h / 2, -4.1);
    const r = box(4.4, 0.14, 2.6, roof, g, x, h + 0.35, -3.2); r.rotation.x = 0.42;
    for (const dx of [-0.9, 0.9]) { mesh(new THREE.PlaneGeometry(1.0, 1.0), wm, g, x + dx, 1.5, -2.38, false); for (let j = 0; j < 4; j++) box(0.03, 1.0, 0.03, std('#3a2418'), g, x + dx - 0.42 + j * 0.28, 1.5, -2.35); }
    const s = [['床屋', RED], ['茶', '#2f7a4a'], ['米', NAVY], ['酒', RED]][i];
    board(g, 0.6, 1.2, (c, W, H) => { plate(c, W, H, s[1], CREAM, 0.05); [...s[0]].forEach((q, j) => text(c, q, W / 2, H * (s[0].length === 1 ? 0.5 : 0.28 + j * 0.44), W * 0.68, CREAM, W * 0.8, 900, JP)); }, x + (x < 0 ? 1.2 : -1.2), 2.7, -1.9, 0, 0.66, '#2a1a14');
  });
  // the date on a signpost, near the lens
  const post = std('#4a2c1c', 0.8);
  box(0.09, 1.6, 0.09, post, g, 0.78, 0.8, -0.72);
  board(g, 0.86, 0.72, (c, W, H) => { plate(c, W, H, CREAM, RED, 0.05); text(c, 'KOBE', W / 2, H * 0.3, H * 0.36, RED, W * 0.86); text(c, '1949', W / 2, H * 0.7, H * 0.42, INK, W * 0.86); }, 0.78, 1.72, -0.62, 0, 0.7, '#4a2c1c');
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.07, 0.09, 6.4, 8), post, g, s * 3.0, 3.2, -0.9);
  for (const z of [-0.9, -0.6]) bulbString(g, V(-3, 5.6, z), V(3, 5.6, z), z < -0.8 ? 12 : 1, 0.4, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.8) }));
  bike(g, -1.9, 0.0);
  for (const [x, y, z, k, c] of [[-1.5, 2.2, -0.6, 7, '#ffb060'], [1.5, 2.2, -0.6, 7, '#ffb060'], [0, 2.0, -2.8, 3, '#ffd090'], [0, 4.8, 0.4, 8, '#ffcf90'], [-4.6, 2.2, -0.4, 6, '#ffb868'], [4.7, 2.2, -0.4, 6, '#ffb868'], [0, 2.4, 3, 4, '#ffd0a0']] as [number, number, number, number, string][]) ctx.light('kobe', c, k, x, y, z, 11);
}

// ================================================================ work: his workshop
function drawShoeSide(c: C2, s: number) {
  c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = INK;
  c.save(); c.scale(s, s);
  c.beginPath(); c.moveTo(-52, -84); c.lineTo(-6, -84); c.quadraticCurveTo(0, -46, 40, -34); c.quadraticCurveTo(80, -28, 78, 0); c.lineTo(-56, 0); c.closePath();
  c.fillStyle = '#f0e2c0'; c.fill(); c.stroke();
  c.fillStyle = '#c8402e'; c.beginPath(); c.arc(-30, -52, 11, 0, 7); c.fill();
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-12 + i * 12, -66 + i * 9); c.lineTo(8 + i * 11, -68 + i * 10); c.stroke(); }
  c.fillStyle = '#b8543a'; c.beginPath(); c.roundRect(-62, -4, 146, 18, 6); c.fill(); c.stroke();
  c.restore();
}
function work(ctx: Ctx) {
  const g = group(ctx, 'work');
  floor(g, 12, 7, paint('wood', { base: '#7a5234', seed: 51, grime: 0 }), 0, 0.6);
  box(12, 3.9, 0.2, paint('boards', { base: '#6a4632', seed: 52, grime: 0 }), g, 0, 1.95, -2.3);
  for (const s of [-1, 1]) box(0.2, 3.9, 7, paint('boards', { base: '#4a3428', seed: 53, grime: 0 }), g, s * 4.2, 1.95, 1);
  box(12, 0.2, 7, std('#2e2024', 0.9), g, 0, 3.9, 0.6);
  const wood = paint('wood', { base: '#a8703e', seed: 54, grime: 0 }), dark = paint('wood', { base: '#5a3622', seed: 55, grime: 0 });
  // shelves of shoes, boxes and jars
  const l: { p: THREE.Vector3; ry: number; c: string }[] = [];
  for (const x of [-0.55, 3.35, -3.4]) for (let r = 0; r < 5; r++) {
    const y = 0.55 + r * 0.5; box(1.5, 0.05, 0.4, dark, g, x, y, -2.0);
    if (r % 2) jars(g, x - 0.68, y + 0.025, -1.98, 1.35); else for (let i = 0; i < 5; i++) l.push({ p: V(x - 0.56 + i * 0.28, y + 0.026, -1.96), ry: 0.8, c: ['#8a5430', '#efe0bc', '#4a3430', '#b87a44'][(i + r) % 4] });
  }
  shoeRow(g, l, 0.88);
  // the bench
  box(3.0, 0.1, 0.85, wood, g, 0, 0.82, 0.05);
  box(2.8, 0.7, 0.06, dark, g, 0, 0.42, 0.36);
  for (const s of [-1, 1]) box(0.12, 0.78, 0.7, dark, g, s * 1.36, 0.39, 0.0);
  for (const [x, c] of [[-1.25, '#a84a2e'], [-1.05, '#efe0bc'], [-1.16, '#5a3a2a']] as [number, string][]) { const r = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 16), std(c, 0.8), g, x, x === -1.16 ? 1.075 : 0.945, -0.08); r.rotation.x = Math.PI / 2; }
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 16), std('#d8a030', 0.4, 0.3), g, 1.22, 0.935, 0.12);
  for (let i = 0; i < 4; i++) { const o = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), std(['#c8402e', '#e8c35a', '#6a9a6a', '#8a5430'][i], 0.6), g, 1.2 + i * 0.016, 1.07, 0.1 + i * 0.012); o.rotation.z = 0.15 - i * 0.12; }
  // the cobbler's stand: the shoe upside down, its sole to us
  const st = group2(g); st.position.set(0.36, 0.87, 0.12);
  mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.04, 20), std('#3a3a44', 0.4, 0.6), st, 0, 0.02, 0);
  mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.3, 12), std('#3a3a44', 0.4, 0.6), st, 0, 0.17, 0);
  const turn = group2(st); turn.position.y = 0.3;
  const wip = shoe(turn, 0, 0.24, 0, 1.3, 0, { cups: 1 }); wip.rotation.set(Math.PI, 0, 0);
  // the drawing on the wall: a basketball shoe
  board(g, 1.6, 1.5, (c, W, H) => {
    c.fillStyle = '#24508a'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(200,225,255,0.25)'; c.lineWidth = 2;
    for (let i = 0; i < W; i += W / 14) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
    text(c, 'BASKETBALL', W / 2, H * 0.12, H * 0.13, CREAM, W * 0.86); text(c, 'SHOE', W / 2, H * 0.25, H * 0.13, '#ffd34a', W * 0.86);
    c.save(); c.translate(W * 0.47, H * 0.76); drawShoeSide(c, W / 200); c.restore();
    c.fillStyle = '#d9702a'; c.beginPath(); c.arc(W * 0.83, H * 0.42, W * 0.085, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.moveTo(W * 0.745, H * 0.42); c.lineTo(W * 0.915, H * 0.42); c.moveTo(W * 0.83, H * 0.33); c.lineTo(W * 0.83, H * 0.51); c.stroke();
  }, 1.55, 2.2, -2.12, 0, 0.72, '#4a2c1c');
  // the sole, cut open: its cups get shallower
  const cut = live<{ d: number }>(1.75, 1.6, 300, (c, W, H, s) => {
    plate(c, W, H, '#fff3d8', '#4a2c1c', 0.03);
    text(c, 'SUCTION CUPS', W / 2, H * 0.12, H * 0.13, INK, W * 0.86);
    const n = 5, x0 = W * 0.1, w = (W * 0.8) / n, top = H * 0.3, bot = H * 0.66, dep = (0.07 + 0.2 * s.d) * H;
    c.beginPath(); c.moveTo(x0, top); c.lineTo(x0 + n * w, top); c.lineTo(x0 + n * w, bot);
    for (let i = n - 1; i >= 0; i--) { const a = x0 + i * w; c.lineTo(a + w * 0.86, bot); c.bezierCurveTo(a + w * 0.84, bot - dep * 1.33, a + w * 0.16, bot - dep * 1.33, a + w * 0.14, bot); c.lineTo(a, bot); }
    c.closePath(); c.fillStyle = '#d8704a'; c.fill(); c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = '#c98f4c'; c.fillRect(x0 - W * 0.04, bot + 5, n * w + W * 0.08, H * 0.05); c.lineWidth = 6; c.strokeRect(x0 - W * 0.04, bot + 5, n * w + W * 0.08, H * 0.05);
    const ok = s.d < 0.15;
    text(c, ok ? 'SHALLOW' : 'TOO DEEP', W / 2, H * 0.86, H * 0.17, ok ? '#2a8a4a' : RED, W * 0.84);
  }, (s) => s.d.toFixed(2), g, -1.85, 1.95, -1.36, 0, 0.72, { d: 1 });
  box(1.9, 1.75, 0.06, dark, g, -1.85, 1.95, -1.42);
  for (const s of [-1, 1]) { const o = box(0.07, 2.0, 0.07, dark, g, -1.85 + s * 0.75, 1.0, -1.5); o.rotation.z = -s * 0.06; }
  for (const x of [-2.0, 0.1, 2.0]) { ironLantern(g, x, 3.8, 0.1, 0.5, 1.2); ctx.light('work', '#ffbc74', 8, x, 2.75, 0.7, 8); }
  ctx.light('work', '#ffdcb0', 4, 0, 1.9, 2.8, 7);
  return { wip: turn, cut };
}

// ================================================================ dinner: his mother's table
function dinner(ctx: Ctx) {
  const g = group(ctx, 'dinner');
  const mat = canvasTexture(1024, 1024, (c) => { c.fillStyle = '#b8a464'; c.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 1024; y += 5) { c.fillStyle = y % 10 ? 'rgba(80,70,20,0.16)' : 'rgba(255,245,190,0.12)'; c.fillRect(0, y, 1024, 3); } c.fillStyle = '#24402e'; c.fillRect(0, 0, 1024, 26); c.fillRect(0, 512, 1024, 26); });
  const tat = mesh(new THREE.PlaneGeometry(9, 8), new THREE.MeshStandardMaterial({ map: mat, roughness: 0.95 }), g, 0, 0, 0.4, false); tat.rotation.x = -Math.PI / 2; mat.wrapS = mat.wrapT = THREE.RepeatWrapping; mat.repeat.set(3, 2.6);
  const beam = paint('wood', { base: '#4a2c1c', seed: 61, grime: 0 });
  box(9, 3.4, 0.2, paint('burlap', { base: '#b88a5a', seed: 62, grime: 0, scale: 3 }), g, 0, 1.7, -2.5);
  for (const s of [-1, 1]) box(0.2, 3.4, 7, paint('burlap', { base: '#a87a50', seed: 63, grime: 0, scale: 3 }), g, s * 2.9, 1.7, 0.8);
  box(9, 0.2, 7, beam, g, 0, 3.4, 0.8);
  // paper screens lit blue by the night behind
  const paper = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.34, 0.42, 0.74) });
  for (const x of [-1.6, -0.5]) { mesh(new THREE.PlaneGeometry(1.04, 2.1), paper, g, x, 1.1, -2.37, false); for (let i = 0; i < 5; i++) box(1.06, 0.03, 0.04, beam, g, x, 0.25 + i * 0.44, -2.34); for (let i = 0; i < 4; i++) box(0.03, 2.1, 0.035, beam, g, x - 0.5 + i * 0.335, 1.1, -2.335); }
  box(5.8, 0.12, 0.16, beam, g, 0, 2.24, -2.34);
  for (const x of [-2.2, 0.1, 2.3]) box(0.13, 3.4, 0.16, beam, g, x, 1.7, -2.33);
  // the chest, a scroll, a plant
  box(1.5, 0.9, 0.5, beam, g, 1.2, 0.45, -2.05); for (let i = 0; i < 6; i++) box(0.68, 0.25, 0.03, std('#8a5430', 0.6), g, 0.84 + (i % 2) * 0.72, 0.16 + (i >> 1) * 0.29, -1.79);
  jars(g, 0.55, 0.9, -2.05, 1.2);
  board(g, 0.62, 1.05, (c, W, H) => { plate(c, W, H, '#f4ead0', RED, 0.03); c.fillStyle = '#d8402e'; c.beginPath(); c.arc(W * 0.6, H * 0.26, W * 0.2, 0, 7); c.fill(); c.strokeStyle = NAVY; c.lineWidth = W * 0.07; for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 0; x <= 20; x++) c.lineTo((x / 20) * W, H * (0.56 + i * 0.11) + Math.sin(x * 0.9 + i) * H * 0.024); c.stroke(); } }, 1.2, 1.72, -2.3, 0, 0.62, '#4a2c1c');
  pottedPlant(g, -2.3, -1.5, 1.1);
  // the low round table and the dinner on it
  mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.07, 48), paint('wood', { base: '#9a5a30', seed: 64, grime: 0 }), g, 0, 0.42, 0.1);
  mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 40), beam, g, 0, 0.35, 0.1);
  for (const [x, z] of [[-0.6, 0.55], [0.6, 0.55], [-0.6, -0.4], [0.6, -0.4]]) box(0.1, 0.34, 0.1, beam, g, x, 0.17, z);
  const T = 0.457;
  bowl(g, 0, T, 0.42, 0.29, '#2f62a8', std('#dcecc8', 0.6), 0.6);
  const cu = std('#4f9a3a', 0.5), cin = std('#cfe8a8', 0.6), oc = std('#dc5540', 0.45), ow = std('#fff0e8', 0.5);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.032 + 0.2 * Math.sqrt(((i * 7) % 26) / 26), y = T + 0.19 + 0.09 * (1 - r / 0.25) + (i % 3) * 0.008;
    if (i % 2) { const o = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 18), [cu, cin, cin], g, Math.cos(a) * r, y, 0.42 + Math.sin(a) * r); o.rotation.set(0.5 * Math.sin(i), 0, 0.5 * Math.cos(i * 2)); }
    else { const o = mesh(new THREE.TorusGeometry(0.038, 0.02, 10, 18, Math.PI * 1.5), oc, g, Math.cos(a) * r, y + 0.016, 0.42 + Math.sin(a) * r); o.rotation.set(-0.9, 0.4 * Math.sin(i), i); for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.0085, 8, 6), ow, o, Math.cos(k * 1.1 + 0.6) * 0.04, Math.sin(k * 1.1 + 0.6) * 0.04, 0.019, false); }
  }
  const rice = std('#fffaf0', 0.8);
  for (const s of [-1, 1]) { const b = bowl(g, s * 0.56, T, 0.32, 0.12, s > 0 ? '#c8402e' : '#2a2a34', rice, 0.6); mesh(new THREE.SphereGeometry(0.1, 18, 10, 0, 7, 0, 1.4), rice, b, 0, 0.055, 0); mesh(new THREE.CylinderGeometry(0.045, 0.037, 0.09, 16), std('#6a8a5a', 0.6), g, s * 0.3, T + 0.045, 0.02); }
  // the lamp over the table
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.85, 4), std('#1a1a1a'), g, 0, 2.95, -0.4, false);
  mesh(new THREE.ConeGeometry(0.42, 0.24, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#e8dcc0', emissive: '#ffb860', emissiveIntensity: 0.2, side: THREE.DoubleSide }), g, 0, 2.5, -0.4, false);
  mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.2) }), g, 0, 2.4, -0.4, false);
  ctx.light('dinner', '#ffc078', 10, -0.3, 2.15, 0.2, 8);
  ctx.light('dinner', '#ffb070', 5, -1.9, 1.6, 0.8, 6);
  ctx.light('dinner', '#ffb070', 5, 1.9, 1.6, 0.8, 6);
  ctx.light('dinner', '#ffe2ba', 4, 0, 1.6, 2.6, 6);
  const b = bite(g);
  const idea = bubble(g, 1.15, drawIdea, 0, 2.0, -0.9);
  return { bite: b, idea };
}

// ================================================================ hq: the little shop, and what it became
function hq(ctx: Ctx) {
  const g = group(ctx, 'hq');
  floor(g, 50, 40, paint('asphalt', { seed: 71, grime: 0 }), 0, -2);
  floor(g, 14, 5, paint('slabs', { base: '#a8a0a8', seed: 72, grime: 0 }), 0, -1.0, 0.03);
  littleShop(ctx, g, 'hq', 0, -2.4);
  const glass = canvasTexture(512, 1024, (c) => { c.fillStyle = '#1e2a5c'; c.fillRect(0, 0, 512, 1024); for (let y = 8; y < 1020; y += 34) for (let x = 8; x < 500; x += 42) { const v = Math.abs((Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1); c.fillStyle = v < 0.45 ? '#ffd890' : v < 0.7 ? '#8ab4f0' : '#2c3c7a'; c.fillRect(x, y, 34, 24); } });
  const gm = ctx.glow('hq', new THREE.MeshStandardMaterial({ map: glass, emissiveMap: glass, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.95 }), 0.5);
  mesh(new THREE.BoxGeometry(8, 17, 5), gm, g, 0, 8.5, -11);
  box(8.4, 0.4, 5.4, std('#e8ecf4', 0.5), g, 0, 17.2, -11);
  for (const s of [-1, 1]) box(0.35, 17, 0.35, std('#e8ecf4', 0.5), g, s * 4.05, 8.5, -8.4);
  box(6.6, 2.3, 0.3, std('#14245a', 0.5), g, 0, 14.4, -8.25);
  sign(6.3, 2.0, (c, W, H) => { plate(c, W, H, '#1d3aa0', '#ffffff', 0.03); text(c, 'ASICS', W / 2, H * 0.54, H * 0.78, '#ffffff', W * 0.86); }, g, 0, 14.4, -8.08, 0, 150, 0.78);
  const tw = [[-9, 14, -15], [9.5, 12, -14], [-13, 20, -22], [13, 22, -24], [0, 26, -30]];
  tw.forEach(([x, h, z]) => mesh(new THREE.BoxGeometry(6, h, 5), gm, g, x, h / 2, z));
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.6, 10), std('#5a3a28', 0.9), g, s * 3.2, 0.8, -2.2); for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.62, 14, 10), std(i % 2 ? '#3f7a4a' : '#336a44', 0.9), g, s * 3.2 + (R() - 0.5) * 0.8, 2.0 + R() * 0.9, -2.2 + (R() - 0.5) * 0.6); }
  for (const [x, y, z, k, c] of [[-1.5, 2.2, -0.6, 7, '#ffb060'], [1.5, 2.2, -0.6, 7, '#ffb060'], [0, 2.0, -2.8, 3, '#ffd090'], [0, 4.8, 0.6, 7, '#ffcf90'], [0, 12.5, -4.5, 40, '#cfe0ff'], [0, 7.5, -5.5, 20, '#9ab8ff']] as [number, number, number, number, string][]) ctx.light('hq', c, k, x, y, z, 14);
}

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const w: World = { lights: [], glows: [], windows: [], shafts: [], groups: {} as World['groups'] };
  const ctx: Ctx = {
    ...w, root,
    light: (place, color, base, x, y, z, dist = 0) => { w.lights.push({ place, color, base, pos: ORIGIN[place].clone().add(V(x, y, z)), dist }); },
    glow: (place, mat, base) => { w.glows.push({ place, mat, base }); return mat; },
  };
  ginza(ctx); kobe(ctx); hq(ctx);
  return { ...w, ...shop(ctx), ...gym(ctx), ...work(ctx), ...dinner(ctx) };
}
export type OctWorld = ReturnType<typeof buildWorld>;
