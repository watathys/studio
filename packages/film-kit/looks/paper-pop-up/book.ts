// The book, and the camera that looks into it. Two pages stand at a right angle: the back page upright, the front page flat on the
// desk. When a page turns, the leaf between them falls forward: everything on the old page folds flat under it, and everything on
// the new one is pulled up. That is how a real pop-up works (a parallelogram), so whatever stands on a page folds by itself.
import * as THREE from 'three';
import { Pass, target } from '../core/gl';
import type { LookBase } from '../core/look';
import { clamp01, easeInOutSine, easeOutBack, hash1, lerp, remap } from '../core/util';
import type { FilmEngine, Word } from '../types';
import { captionsOf } from '../flat/engine';
import { rect, type C2 } from '../flat/pen';
import { card, cut, PAPER, place, printed, roll, type Print } from './paper';

export const PAGE = { w: 13, deep: 11, high: 17 } as const;
export interface BookStyle extends LookBase { perCaption: number; letter(c: C2, w: number, h: number, text: string): void }
export interface Page {
  /** seconds: when this page starts to open, and how long the turn takes. The first page is already half open at 0 */
  a: number;
  turn?: number;
  /** what is printed on the ground and on the back page */
  ground: Print;
  back: Print;
  paper?: { ground?: string; back?: string };
  /** stand things on it once. z is how far they are in front of the back page (0 to 11), y is up */
  build(page: THREE.Group): void;
  /** move them: s is seconds since the page began to open */
  live?(page: THREE.Group, t: number, s: number): void;
}
/** the camera: it looks at `at` from `far` centimetres, `up` radians above the desk (0.3 low, 1.2 almost straight down), `round` radians to the side */
export interface Eye { at: readonly [number, number, number]; far: number; up: number; round?: number; roll?: number; /** what is sharp, if not `at` */ focus?: readonly [number, number, number]; /** how blurred the rest is; 1 is usual */ blur?: number }
export interface BookFilm { style: BookStyle; pages: readonly Page[]; words: readonly Word[]; eye(t: number): Eye; /** 0 day, 1 night with a lamp */ night?(t: number): number }

const SAMPLES = 28, FOV = 27;
/** how far the turn is, 0 to 1: slow to lift, quick to fall, with a small bounce at the end */
const fall = (k: number): number => { const e = clamp01(k); return e < 0.86 ? easeInOutSine(e / 0.86) ** 1.25 : 1 - 0.035 * Math.sin(((e - 0.86) / 0.14) * Math.PI); };

export function playBook(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, film: BookFilm): FilmEngine {
  const w = Math.round(o.width * o.scale), h = Math.round(o.height * o.scale), r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.localClippingEnabled = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, w / h, 4, 160); scene.background = new THREE.Color('#0e2b28');
  const lamp = (size: number, box: number) => { const l = new THREE.DirectionalLight('#ffffff', 1); l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far: 120 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 2; l.target.position.set(0, 5, 4); scene.add(l, l.target); return l; };
  const key = lamp(2048, 17), dome = lamp(1024, 19), fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 0.4); scene.add(fill); desk(scene);

  const pages = film.pages.map((p, i) => {
    const g = new THREE.Group(), stand = new THREE.Group(); g.matrixAutoUpdate = false; scene.add(g); g.add(stand);
    const ground = cut(rect(-PAGE.w / 2, -PAGE.deep, PAGE.w, PAGE.deep), { paper: p.paper?.ground ?? PAPER.mint, print: p.ground, thick: 0.09 }); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.1;
    const back = cut(rect(-PAGE.w / 2, 0, PAGE.w, PAGE.high), { paper: p.paper?.back ?? PAPER.sky, print: p.back, thick: 0.09 }); back.position.z = -0.1; g.add(ground, back); p.build(stand);
    // a leaf has two sides: on the back of this page is the ground of the next one, which lands face up
    const q = film.pages[i + 1]; if (q) { const m = printed(PAGE.w, PAGE.deep, q.paper?.ground ?? PAPER.mint, q.ground); m.side = THREE.FrontSide; const leaf = new THREE.Mesh(new THREE.PlaneGeometry(PAGE.w, PAGE.deep), m); leaf.rotation.x = Math.PI; leaf.position.set(0, PAGE.deep / 2, -0.24); leaf.receiveShadow = true; g.add(leaf); }
    // the back page is taller than the ground is deep: what would hang over the edge when it lies flat is left out
    clipAt(g, new THREE.Plane(new THREE.Vector3(0, 0, -1), PAGE.deep + 0.02));
    return { p, g, stand };
  });
  const words = captionsOf(film.words, film.style.perCaption).map((c) => ({ ...c, text: c.words.map((x) => x.w + x.p).join(' ') })), strips = words.map((c) => strip(film.style, c.text)); strips.forEach((s) => { s.visible = false; cam.add(s); }); scene.add(cam);

  const one = target(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), sum = target(w, h, { type: THREE.FloatType });
  const add = new Pass('uniform sampler2D tOne; void main(){ gl_FragColor = vec4(min(texture2D(tOne, vUv).rgb, vec3(4.)), 1.); }', { tOne: one.texture }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const show = new Pass(`uniform sampler2D tSum; uniform float uN, uNight; uniform vec2 uSize;
    vec3 film(vec3 x){ x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){ vec3 c = texture2D(tSum, vUv).rgb / uN; c = film(c); c = pow(c, vec3(1. / 2.2)); float y = lum(c); c = mix(vec3(y), c, 1.13); c = mix(c, c * vec3(1.03, 1., .95), 1. - uNight); vec2 v = vUv - .5; c *= 1. - dot(v, v) * .55; c += (h21(vUv * uSize) - .5) * .014; gl_FragColor = vec4(c, 1.); }`, { tSum: sum.texture, uSize: new THREE.Vector2(w, h) });

  const setPages = (t: number): void => {
    let now = 0; film.pages.forEach((p, i) => { if (t >= p.a) now = i; });
    pages.forEach(({ p, g, stand }, i) => {
      const next = film.pages[i + 1], turn = (q: Page) => fall(remap(t, q.a, q.a + (q.turn ?? 1.1))), opened = i <= now ? turn(p) : 0, closed = next && i < now + 1 ? (t >= next.a ? turn(next) : 0) : 0;
      g.visible = i === now || (i === now - 1 && t < next.a + (next.turn ?? 1.1) * 0.86); if (!g.visible) return;
      const up = (1 - opened) * Math.PI * 0.5, over = closed * Math.PI * 0.5, low = 0.012 * i;
      // x stays; y runs along the back page; z runs along the ground page
      g.matrix.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.cos(over) + 1e-3, Math.sin(over)), new THREE.Vector3(0, Math.sin(up), Math.cos(up) + 1e-3)).setPosition(0, low, 0); g.matrixWorldNeedsUpdate = true;
      // card that has just come up trembles
      const since = t - (p.a + (p.turn ?? 1.1) * 0.8), shake = since > 0 ? Math.exp(-since * 3.6) * 0.1 : 0; stand.children.forEach((c, n) => { c.rotation.x = (c.userData.lean ?? 0) + shake * Math.sin(since * 21 + n * 1.7); }); p.live?.(stand, t, t - p.a);
    });
  };
  const setStrips = (t: number): void => words.forEach((c, n) => { const on = c.s - 0.12, off = n + 1 < words.length ? Math.min(words[n + 1].s - 0.12, c.e + 0.6) : c.e + 0.6, s = strips[n]; s.visible = t >= on && t < off; if (!s.visible) return; s.rotation.x = lerp(-1.5, -0.06, easeOutBack(remap(t, on, on + 0.2), 2.2)) - 1.4 * remap(t, off - 0.07, off); });

  const V = THREE.Vector3, right = new V(), high = new V(), look = new V(), from = new V(), eyeAt = new V(), aim = new V();
  return {
    frame(t) {
      setStrips(t); const e = film.eye(t), night = film.night?.(t) ?? 0, round = e.round ?? 0;
      aim.set(...e.at); from.set(Math.sin(round) * Math.cos(e.up), Math.sin(e.up), Math.cos(round) * Math.cos(e.up)).multiplyScalar(e.far).add(aim); cam.position.copy(from); cam.up.set(Math.sin(e.roll ?? 0), Math.cos(e.roll ?? 0), 0); cam.lookAt(aim); cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0); high.setFromMatrixColumn(cam.matrixWorld, 1); look.setFromMatrixColumn(cam.matrixWorld, 2).negate();
      const focus = new V(...(e.focus ?? e.at)).sub(from).dot(look), lens = 0.5 * (e.blur ?? 1), sharp = 21; r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear();
      key.color.set(night > 0.5 ? '#c4d4ff' : '#ffeacb'); key.intensity = lerp(3.35, 2, night); dome.color.set(night > 0.5 ? '#7f98e0' : '#d8e8f4'); dome.intensity = lerp(1.4, 0.95, night); fill.intensity = lerp(0.55, 0.4, night); fill.color.set(night > 0.5 ? '#8fa8ff' : '#fff4e4'); fill.groundColor.set(night > 0.5 ? '#39508a' : '#e8c9a4');
      for (let i = 0; i < SAMPLES; i++) {
        // the same small steps every frame: lens, lamp and sky are each sampled all over, so nothing flickers
        const u = (i + 0.5) / SAMPLES, g1 = (i * 0.7548777) % 1, g2 = (i * 0.5698403) % 1, a = g1 * 6.2832, d = Math.sqrt(u), dx = Math.cos(a) * d * lens, dy = Math.sin(a) * d * lens;
        eyeAt.copy(from).addScaledVector(right, dx).addScaledVector(high, dy); cam.position.copy(eyeAt); cam.fov = FOV; cam.updateProjectionMatrix(); const m = cam.projectionMatrix.elements, tan = Math.tan((FOV * Math.PI) / 360);
        // the picture shifts back so what is in focus stays where it is
        m[8] += (-dx / (focus * tan * cam.aspect)) * 1 + ((g2 - 0.5) * 2) / w; m[9] += -dy / (focus * tan) + ((((i * 0.618) % 1) - 0.5) * 2) / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
        // the words are pinned to the eye: undo the lens for them
        strips.forEach((s) => { if (s.visible) { s.position.set((-dx * sharp) / focus, -2.86 - (dy * sharp) / focus, -sharp); } });
        key.position.set(-15 + (g2 - 0.5) * 7, 30 + (g1 - 0.5) * 5, 20 + (((i * 0.4142) % 1) - 0.5) * 7); const z = 0.18 + 0.82 * ((i * 0.3247) % 1), q = Math.sqrt(1 - z * z), b = i * 2.39996; dome.position.set(Math.cos(b) * q * 46, 5 + z * 46, 4 + Math.abs(Math.sin(b)) * q * 46 - 8);
        // the shutter: a page that falls is a little blurred
        setPages(t + (((i * 0.3819) % 1) - 0.5) * 0.02); r.setRenderTarget(one); r.clear(); r.render(scene, cam); add.run(r, sum);
      }
      show.set({ uN: SAMPLES, uNight: night }).run(r, null);
    },
    dispose() { r.dispose(); },
  };
}
/** every material in the group gets its own copy that ends at the plane */
function clipAt(g: THREE.Group, plane: THREE.Plane): void {
  const own = new Map<THREE.Material, THREE.Material>(), copy = (m: THREE.Material): THREE.Material => { const c = own.get(m) ?? m.clone(); c.clippingPlanes = [plane]; own.set(m, c); return c; };
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material); });
}
/** the card with the words, hinged at its foot */
function strip(style: BookStyle, text: string): THREE.Group { const probe = document.createElement('canvas').getContext('2d')!; probe.font = '600 100px Fredoka'; const wide = Math.min(5.1, (probe.measureText(text).width / 100) * 0.52 + 0.75), hi = 0.86, g = new THREE.Group(), c = cut(rect(-wide / 2, 0, wide, hi), { print: (p, w, h) => style.letter(p, w, h, text), thick: 0.03 }); g.add(c); return g; }

/** the desk: a cutting mat, a pencil, a ruler, scraps, and the block of the book itself */
function desk(scene: THREE.Scene): void {
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), printed(90, 90, '#1f6a5c', (c, w, _h, u) => { for (let i = 0; i * u <= w; i++) { c.strokeStyle = i % 5 ? 'rgba(214,240,214,0.16)' : 'rgba(224,246,220,0.5)'; c.lineWidth = i % 5 ? 1 : 1.8; c.beginPath(); c.moveTo(i * u, 0); c.lineTo(i * u, w); c.moveTo(0, i * u); c.lineTo(w, i * u); c.stroke(); } })); mat.rotation.x = -Math.PI / 2; mat.position.y = -1.7; mat.receiveShadow = true; scene.add(mat);
  const leaves: Print = (c, w, h) => { for (let y = 0; y < h; y += 4) { c.fillStyle = hash1(y) > 0.5 ? '#e4d5b4' : '#c9b48c'; c.fillRect(0, y, w, 2); } }, add = (o: THREE.Object3D) => { o.traverse((m) => { m.castShadow = m.receiveShadow = true; }); scene.add(o); };
  const slab = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[]) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), edge = printed(PAGE.w, 1.2, '#f2e6c9', leaves), cover = card('#b23a35');
  add(place(slab(PAGE.w - 0.15, 1.25, PAGE.deep - 0.1, [edge, edge, card('#f4e8cc'), edge, edge, edge]), 0, -0.78, PAGE.deep / 2)); add(place(slab(PAGE.w + 0.7, 0.2, PAGE.deep + 0.7, cover), 0, -1.5, PAGE.deep / 2)); add(place(slab(PAGE.w - 0.15, PAGE.high - 0.1, 1.2, edge), 0, PAGE.high / 2, -0.78)); add(place(slab(PAGE.w + 0.7, PAGE.high + 2, 0.2, cover), 0, PAGE.high / 2 - 0.7, -1.5));
  const pencil = new THREE.Group(), stick = roll(0.32, 0.32, 15, PAPER.mustard, { pleats: 6 }), tip = roll(0.32, 0.03, 1.2, PAPER.sand); tip.position.y = 15.6; pencil.add(stick, tip); pencil.rotation.set(Math.PI / 2, 0, 0.5); pencil.position.set(-12.5, -1.3, 8); add(pencil);
  for (let i = 0; i < 9; i++) { const s = cut([[0, 0], [1.6 + hash1(i), 0.3], [1.2, 1.4 + hash1(i * 3)], [0.2, 1]], { paper: [PAPER.coral, PAPER.butter, PAPER.sky, PAPER.pink][i % 4], fold: 0.8, bend: 0.2 }); s.rotation.set(-Math.PI / 2, 0, i * 1.3); s.position.set((i % 2 ? 1 : -1) * (8.2 + 3 * hash1(i * 5)), -1.5, 1 + hash1(i * 7) * 15); add(s); }
}
