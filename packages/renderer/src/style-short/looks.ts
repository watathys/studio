// The light: the Calpis-approved night (the worked example's EXT / INT_LIT and its night TRIM), one Look per place, from
// the Podium kit; and dusk, golden and day versions of each, built from the starter kit's solved daylight.
import * as THREE from 'three';
import type { Grade } from './engine/core';
import { MOON_DIR, ORIGIN, type Place } from './places/podium';
import type { Light } from './plan';
import type { PlaceId, SetDef } from './sets';

export type EnvKind = 'night' | 'warm' | 'morning' | 'day';
export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  place: Place;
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
  /** multiplied onto the grade (exposure, gamma, lift, contrast, sat): the night TRIM was measured on night renders */
  trim: Partial<Grade>;
}
const sh = (p: PlaceId, x: number, z: number, half: number): [number, number, number] => [ORIGIN[p].x + x, ORIGIN[p].z + z, half];
const NIGHT_SKY: SkyLook = { top: '#16297e', horizon: '#4f63c4', bottom: '#3a4a9e', clouds: 0.3, cloudCol: '#3a4aa0', stars: 1, moon: 1, bands: 0.45 };

const EXT: Look = {
  place: 'street',
  hemiSky: '#5a6cd0', hemiGround: '#3a3050', hemi: 1.0, envKind: 'night', env: 0.9,
  key: 1.6, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#3a4a9e', fogDensity: 0.012, clear: '#3a4a9e', tint: [0.8, 0.84, 1.04],
  ink: 0.9, bloom: 0.4, bloomThreshold: 0.95,
  grade: { exposure: 1.15, lift: 0.115, gain: 0.9, sat: 1.35, contrast: 0.97, liftTint: [0.85, 0.85, 1.15] },
  shadow: sh('street', 0, 0, 16),
  sky: NIGHT_SKY, lamp: 1, morning: 0, motes: 0, shafts: 0, shaftCol: '#9fb4ff',
  moonSky: new THREE.Vector3(0.18, 0.42, -0.89).normalize(),
  trim: { exposure: 1.52, gamma: 0.86, lift: 0.9, contrast: 1.03, sat: 1 },
};
const INT_LIT: Look = {
  ...EXT,
  hemiSky: '#6a4a3a', hemiGround: '#1e1418', hemi: 0.3, envKind: 'warm', env: 0.35,
  key: 1.0, keyColor: '#a9b8ff',
  fog: '#3a2228', fogDensity: 0.015, clear: '#3a2228', tint: [1.04, 0.95, 0.86],
  bloom: 0.35, bloomThreshold: 1.1,
  grade: { exposure: 0.95, lift: 0.115, gain: 0.9, sat: 1.06, contrast: 0.97, warm: -0.015, liftTint: [1.02, 0.84, 1.04] },
  motes: 0.6, shafts: 0.35,
};

export const TIRE: Look = { ...INT_LIT, place: 'tire', keyDir: new THREE.Vector3(-0.6, 0.55, 0.58).normalize(), shadow: sh('tire', 0, 0, 8), shafts: 0, motes: 0.7 };
export const STREET: Look = {
  ...EXT,
  place: 'street',
  grade: { ...EXT.grade, exposure: 0.95 },
  bloom: 0.34,
  keyDir: new THREE.Vector3(-0.45, 0.55, -0.7).normalize(),
  shadow: sh('street', 0, -2, 18),
  moonSky: new THREE.Vector3(0.3, 0.42, -0.86).normalize(),
};
/** the aerial: the same street, seen from high up, a wider shadow */
export const TOWN: Look = { ...STREET, fogDensity: 0.006, shadow: sh('street', 0, -30, 60) };
export const ATTIC: Look = {
  ...INT_LIT,
  place: 'attic',
  hemiSky: '#4a4a7a', hemi: 0.45, env: 0.4,
  key: 2.4, keyColor: '#a9b8ff', keyDir: new THREE.Vector3(-0.1, 0.42, -0.9).normalize(),
  shadow: sh('attic', 0, -1, 6), motes: 0.9, shafts: 0.8, shaftCol: '#9fb4ff',
};
export const ATTIC_MORNING: Look = {
  ...INT_LIT,
  place: 'attic',
  hemiSky: '#8a6a4a', hemi: 0.55, envKind: 'morning', env: 0.5,
  key: 3.6, keyColor: '#ffd7a0', keyDir: new THREE.Vector3(-0.1, 0.42, -0.9).normalize(),
  fog: '#4a2e26', clear: '#4a2e26', tint: [1.06, 0.98, 0.9],
  grade: { exposure: 1.0, lift: 0.11, gain: 0.92, sat: 1.12, contrast: 0.98, warm: 0.01, liftTint: [1.02, 0.86, 1.0] },
  shadow: sh('attic', 0, -1, 6),
  lamp: 0.25, morning: 1, motes: 1.0, shafts: 0.9, shaftCol: '#ffcf8a',
};
export const APT: Look = {
  ...INT_LIT,
  place: 'apt',
  hemiSky: '#3a4c96', hemiGround: '#1a1426', hemi: 0.6, env: 0.5,
  key: 2.6, keyColor: '#a9b8ff', keyDir: new THREE.Vector3(-0.25, 0.5, -0.83).normalize(),
  tint: [0.94, 0.92, 0.98],
  grade: { exposure: 1.1, lift: 0.11, gain: 0.9, sat: 1.1, contrast: 0.97, liftTint: [0.94, 0.84, 1.1] },
  shadow: sh('apt', 0, -1, 4), motes: 0.8, shafts: 0.9,
};
export const OFFICE: Look = { ...INT_LIT, place: 'office', keyDir: new THREE.Vector3(0.3, 0.5, 0.8).normalize(), shadow: sh('office', 0, -1, 5), shafts: 0, motes: 0.7 };
export const VC: Look = {
  ...INT_LIT,
  place: 'vc',
  hemiSky: '#5a5a8a', hemi: 0.5, env: 0.5,
  key: 1.2, keyColor: '#a9b8ff', keyDir: new THREE.Vector3(0.1, 0.5, -0.86).normalize(),
  tint: [0.98, 0.94, 0.94],
  grade: { exposure: 1.0, lift: 0.11, gain: 0.9, sat: 1.12, contrast: 0.98, liftTint: [0.94, 0.86, 1.1] },
  shadow: sh('vc', 0, -1, 6), shafts: 0, motes: 0.4,
};
export const STAGE: Look = {
  ...INT_LIT,
  place: 'stage',
  hemi: 0.25, key: 0.6, keyDir: new THREE.Vector3(0.1, 0.8, 0.6).normalize(),
  shadow: sh('stage', 0, -2, 9), shafts: 0, motes: 0.9,
  grade: { ...INT_LIT.grade, exposure: 0.9, sat: 1.12 }, bloom: 0.25, fogDensity: 0.006,
};
export const HQ: Look = { ...INT_LIT, place: 'hq', hemi: 0.4, keyDir: new THREE.Vector3(0.3, 0.8, 0.5).normalize(), shadow: sh('hq', 0, -2, 9), shafts: 0, motes: 0.7, fogDensity: 0.01 };

export const SUN_DIR = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
const DAY_SKY: SkyLook = { top: '#2f86d0', horizon: '#9ccfe6', bottom: '#b4d8ea', clouds: 0.45, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 };
const GOLD_SKY: SkyLook = { top: '#3a5aa8', horizon: '#ffb070', bottom: '#e8a070', clouds: 0.4, cloudCol: '#ffd0a0', stars: 0, moon: 0, bands: 0 };
const DUSK_SKY: SkyLook = { top: '#22348e', horizon: '#8a7ad0', bottom: '#4a5aae', clouds: 0.35, cloudCol: '#6a5aa8', stars: 0.4, moon: 0.6, bands: 0.3 };
const NO_TRIM: Partial<Grade> = { exposure: 1, gamma: 1, lift: 1, contrast: 1, sat: 1 };

const NIGHT_OF: Record<PlaceId, Look> = { tire: TIRE, street: STREET, attic: ATTIC, apt: APT, office: OFFICE, vc: VC, stage: STAGE, hq: HQ };
/** rooms whose windows let the day in (the stage and the lobby keep their own lamps) */
const DAYLIT: Partial<Record<string, boolean>> = { tire: true, attic: true, apt: true, office: true, vc: true };

function dusk(n: Look): Look {
  return n.place === 'street'
    ? { ...n, sky: DUSK_SKY, fog: '#4a5aae', clear: '#4a5aae', hemi: 1.15, grade: { ...n.grade, exposure: (n.grade.exposure ?? 1) * 1.12 } }
    : { ...n, grade: { ...n.grade, exposure: (n.grade.exposure ?? 1) * 1.1 }, hemi: n.hemi * 1.3 };
}
function golden(n: Look): Look {
  if (n.place === 'street')
    return {
      ...n, sky: GOLD_SKY, hemiSky: '#ffd8b0', hemiGround: '#6a4a3a', hemi: 1.0, envKind: 'morning', env: 0.8,
      key: 2.6, keyColor: '#ffc480', keyDir: new THREE.Vector3(-0.7, 0.28, -0.65).normalize(),
      fog: '#e8a878', fogDensity: 0.008, clear: '#e8a878', tint: [1.05, 0.96, 0.86], ink: 0.7, bloom: 0.3, bloomThreshold: 1.05,
      grade: { exposure: 1.0, lift: 0.08, gain: 0.95, sat: 1.12, contrast: 1.0, warm: 0.02 }, lamp: 0.5, trim: NO_TRIM,
    };
  if (!DAYLIT[n.place]) return dusk(n);
  return {
    ...n, hemiSky: '#ffc890', hemiGround: '#3a2418', hemi: 0.7, envKind: 'morning', env: 0.55,
    key: 3.0, keyColor: '#ffc480', tint: [1.06, 0.97, 0.88],
    grade: { exposure: 1.0, lift: 0.1, gain: 0.94, sat: 1.12, contrast: 0.98, warm: 0.015, liftTint: [1.02, 0.88, 1.0] },
    lamp: 0.55, morning: 1, shafts: n.shafts > 0 ? 0.9 : 0, shaftCol: '#ffc070', trim: { exposure: 1.2, gamma: 0.92, lift: 0.95, contrast: 1.02, sat: 1 },
  };
}
function day(n: Look): Look {
  if (n.place === 'street')
    return {
      ...n, sky: DAY_SKY, hemiSky: '#cfe8f4', hemiGround: '#7a6a52', hemi: 1.1, envKind: 'day', env: 0.9,
      key: 2.6, keyColor: '#fff1dc', keyDir: SUN_DIR, fog: '#b4d8ea', fogDensity: 0.006, clear: '#9fcde6', tint: [1, 1, 1],
      ink: 0.5, bloom: 0.15, bloomThreshold: 1.2, grade: { exposure: 1.0, lift: 0.07, gain: 1.0, sat: 1.0, contrast: 1.0 }, lamp: 0, trim: NO_TRIM,
    };
  if (!DAYLIT[n.place]) return dusk(n);
  return {
    ...n, hemiSky: '#ffe0bc', hemiGround: '#4a3a2e', hemi: 1.0, envKind: 'morning', env: 0.6,
    key: 3.4, keyColor: '#fff1dc', tint: [1.03, 1.0, 0.95], ink: 0.75,
    grade: { exposure: 1.0, lift: 0.09, gain: 0.96, sat: 1.06, contrast: 0.99, liftTint: [1.0, 0.94, 1.0] },
    lamp: 0.35, morning: 1, shafts: n.shafts > 0 ? 0.7 : 0, shaftCol: '#fff0c8', trim: { exposure: 1.25, gamma: 0.9, lift: 0.95, contrast: 1.0, sat: 1 },
  };
}

/** A place drawn for this video, lit like the kit's street or its office, with the window light of its attic. */
export function lookForSet(set: SetDef, light: Light): Look {
  if (!set.made) return lookFor(set.place as PlaceId, light);
  const look = lookFor(set.indoor ? 'office' : 'street', light);
  return { ...look, place: set.place, shadow: [set.at, 0, set.indoor ? 6 : 14], ...(set.indoor ? { keyDir: ROOM_KEY } : {}) };
}
const ROOM_KEY = new THREE.Vector3(-0.4, 0.62, 0.68).normalize();

/** A place in a light. */
export function lookFor(place: PlaceId, light: Light): Look {
  const n = NIGHT_OF[place];
  return light === 'night' ? n : light === 'dusk' ? dusk(n) : light === 'golden' ? golden(n) : day(n);
}

export function skyLight(renderer: THREE.WebGLRenderer): Record<EnvKind, THREE.Texture> {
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
    day: env('#2f86d0', '#9ccfe6', '#7a6a52', [[SUN_DIR, '#fff4dc', 3, 4]]),
  };
}
