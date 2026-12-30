// Donpen: the Calpis-approved light (the worked example's EXT / INT_LIT / INT_DARK and its night TRIM), one Look per place.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { MOON_DIR, ORIGIN, Place } from './kit';

export type EnvKind = 'night' | 'warm' | 'morning';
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
}
const sh = (p: Place, x: number, z: number, half: number): [number, number, number] => [ORIGIN[p].x + x, ORIGIN[p].z + z, half];
const NIGHT_SKY: SkyLook = { top: '#16297e', horizon: '#4f63c4', bottom: '#3a4a9e', clouds: 0.3, cloudCol: '#3a4aa0', stars: 1, moon: 1, bands: 0.45 };

const EXT: Look = {
  place: 'kobe',
  hemiSky: '#5a6cd0', hemiGround: '#3a3050', hemi: 1.0, envKind: 'night', env: 0.9,
  key: 1.6, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#3a4a9e', fogDensity: 0.012, clear: '#3a4a9e', tint: [0.8, 0.84, 1.04],
  ink: 0.9, bloom: 0.4, bloomThreshold: 0.95,
  grade: { exposure: 1.15, lift: 0.115, gain: 0.9, sat: 1.35, contrast: 0.97, liftTint: [0.85, 0.85, 1.15] },
  shadow: sh('kobe', 0, 0, 16),
  sky: NIGHT_SKY, lamp: 1, morning: 0, motes: 0, shafts: 0, shaftCol: '#9fb4ff',
  moonSky: new THREE.Vector3(0.18, 0.42, -0.89).normalize(),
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

/** a lamp-lit room: warm lanterns, plum shadows, a cool key from the camera side so faces of things read */
const room = (place: Place, o: Partial<Look> = {}): Look => ({
  ...INT_LIT, place, hemiSky: '#6a5060', hemi: 0.42, env: 0.42,
  key: 1.0, keyColor: '#ffd9b0', keyDir: new THREE.Vector3(0.35, 0.6, 0.72).normalize(),
  shadow: sh(place, 0, -0.5, 5), motes: 0.7, shafts: 0, ...o,
});
export const SHOP = room('shop', { shadow: sh('shop', 0, -1, 6), motes: 0.3, tint: [1.02, 0.97, 0.92] });
export const GYM = room('gym', { shadow: sh('gym', 0.8, -0.5, 8), motes: 0.5, tint: [1.02, 0.96, 0.9] });
export const WORK = room('work', { shadow: sh('work', 0, 0, 6) });
export const DINNER = room('dinner', { motes: 0.4, hemi: 0.36, key: 0.8 });
const out = (place: Place, x: number, z: number, half: number, o: Partial<Look> = {}): Look => ({
  ...EXT, place, grade: { ...EXT.grade, exposure: 0.95 }, bloom: 0.32,
  keyDir: new THREE.Vector3(-0.35, 0.6, 0.65).normalize(), shadow: sh(place, x, z, half), tint: [0.92, 0.9, 1.0],
  moonSky: new THREE.Vector3(-0.28, 0.42, -0.86).normalize(), ...o,
});
export const KOBE = out('kobe', 0, -1, 12, { grade: { ...EXT.grade, exposure: 1.05 } });
export const GINZA = out('ginza', 0, -2, 12);
export const HQ = out('hq', 0, -4, 16);

/** the worked example's night trim */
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
