// The light: one Look per place and time of day. places() in set.ts gives a film its room(), day() and out(), made from these.
import * as THREE from 'three';
import type { Grade } from './core';

export const MOON_DIR = new THREE.Vector3(0.35, 0.55, -0.76).normalize();

export type EnvKind = 'night' | 'warm' | 'morning';
export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  place: string;
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
  /** windows that have a morning picture: 0 night, 1 morning */
  morning: number;
  motes: number;
  shafts: number;
  shaftCol: string;
  moonSky: THREE.Vector3;
}
const NIGHT_SKY: SkyLook = { top: '#16297e', horizon: '#4f63c4', bottom: '#3a4a9e', clouds: 0.3, cloudCol: '#3a4aa0', stars: 1, moon: 1, bands: 0.45 };

export const EXT: Look = {
  place: '',
  hemiSky: '#5a6cd0', hemiGround: '#3a3050', hemi: 1.0, envKind: 'night', env: 0.9,
  key: 1.6, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#3a4a9e', fogDensity: 0.012, clear: '#3a4a9e', tint: [0.8, 0.84, 1.04],
  ink: 0.9, bloom: 0.4, bloomThreshold: 0.95,
  grade: { exposure: 1.15, lift: 0.115, gain: 0.9, sat: 1.35, contrast: 0.97, liftTint: [0.85, 0.85, 1.15] },
  shadow: [0, 0, 16],
  sky: NIGHT_SKY, lamp: 1, morning: 0, motes: 0, shafts: 0, shaftCol: '#9fb4ff',
  moonSky: new THREE.Vector3(0.18, 0.42, -0.89).normalize(),
};
export const INT_LIT: Look = {
  ...EXT,
  hemiSky: '#6a4a3a', hemiGround: '#1e1418', hemi: 0.3, envKind: 'warm', env: 0.35,
  key: 1.0, keyColor: '#a9b8ff',
  fog: '#3a2228', fogDensity: 0.015, clear: '#3a2228', tint: [1.04, 0.95, 0.86],
  bloom: 0.35, bloomThreshold: 1.1,
  grade: { exposure: 0.95, lift: 0.115, gain: 0.9, sat: 1.06, contrast: 0.97, warm: -0.015, liftTint: [1.02, 0.84, 1.04] },
  motes: 0.6, shafts: 0.35,
};

const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

export type LookPart = Partial<Omit<Look, 'place' | 'shadow'>> & { /** where the sun or moon throws sharp shadows: x, z and half the width, in the place's own metres */ shadow?: [number, number, number] };
/** The three kinds of light, for one place at x = ox. */
export function looksOf(place: string, ox: number) {
  const made = (base: Look, own: LookPart, { shadow, ...o }: LookPart, at: [number, number, number]): Look => {
    const [x, z, half] = shadow ?? own.shadow ?? at;
    return { ...base, ...own, ...o, place, shadow: [ox + x, z, half], grade: { ...base.grade, ...own.grade, ...o.grade } };
  };
  const evening: LookPart = {
    hemiSky: '#8a7080', hemiGround: '#3a2a28', hemi: 0.6, env: 0.45, key: 0.55, keyColor: '#ffd9b0', keyDir: dir(0.35, 0.6, 0.72),
    motes: 0.4, shafts: 0, tint: [1.13, 1.08, 1.0], lamp: 0.55, bloom: 0.16, bloomThreshold: 1.35, grade: { gain: 0.99 },
  };
  return {
    /** a lamp-lit room in the evening: warm lamps, a soft key from the camera's side */
    room: (o: LookPart = {}) => made(INT_LIT, evening, o, [0, -0.5, 5]),
    /** a room by day: a bright sky, the sun as the key */
    day: (o: LookPart = {}) => made(INT_LIT, {
      ...evening, hemiSky: '#cfe0f4', hemiGround: '#8a6a50', hemi: 0.75, envKind: 'morning', env: 0.4, key: 1.5, keyColor: '#ffe6bc',
      keyDir: dir(-0.55, 0.65, 0.55), fog: '#8a7468', clear: '#8a7468', tint: [1.12, 1.09, 1.04], lamp: 0.5, morning: 1,
    }, o, [0, -0.5, 5]),
    /** outside on a blue night, lit windows and lamps */
    out: (o: LookPart = {}) => made(EXT, {
      grade: { exposure: 1.0, gain: 0.99 }, bloom: 0.14, bloomThreshold: 1.5, keyDir: dir(-0.35, 0.6, 0.65), tint: [1.02, 0.99, 1.07], moonSky: dir(-0.28, 0.42, -0.86),
    }, o, [0, -1, 12]),
  };
}

/** on top of every look's grade */
export const TRIM: Partial<Grade> = { exposure: 1.52, gamma: 0.86, lift: 0.9, contrast: 1.03, sat: 1 };

export function skyLight(renderer: THREE.WebGLRenderer) {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    night: env('#16204a', '#3a4880', '#1a1a2a', [[MOON_DIR, '#dfe6ff', 2.5, 3.0], [new THREE.Vector3(1, 0.1, 0.4), '#ffc27a', 2.0, 1.4]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [new THREE.Vector3(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
    morning: env('#6a5a52', '#d8a070', '#2a1c14', [[new THREE.Vector3(-0.1, 0.42, -0.9), '#ffe0b0', 6, 3.5]]),
  };
}
