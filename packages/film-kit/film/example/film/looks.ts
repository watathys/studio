// One light per place, made from the engine's two: outside at night, and a lit room.
import * as THREE from 'three';
import { EXT, INT_LIT, Look } from '../../engine/light';
import { P } from './kit';

type Where = (typeof P.all)[number];
const sh = (p: Where, x: number, z: number, half: number): [number, number, number] => [P.origin[p].x + x, P.origin[p].z + z, half];

/** a lamp-lit room: warm lanterns, plum shadows, a cool key from the camera side so faces of things read */
const room = (place: Where, o: Partial<Look> = {}): Look => ({
  ...INT_LIT, place, hemiSky: '#6a5060', hemi: 0.42, env: 0.42,
  key: 1.0, keyColor: '#ffd9b0', keyDir: new THREE.Vector3(0.35, 0.6, 0.72).normalize(),
  shadow: sh(place, 0, -0.5, 5), motes: 0.7, shafts: 0, ...o,
});
export const SHOP = room('shop', { shadow: sh('shop', 0, -1, 6), motes: 0.3, tint: [1.02, 0.97, 0.92] });
export const GYM = room('gym', { shadow: sh('gym', 0.8, -0.5, 8), motes: 0.5, tint: [1.02, 0.96, 0.9] });
export const WORK = room('work', { shadow: sh('work', 0, 0, 6) });
export const DINNER = room('dinner', { motes: 0.4, hemi: 0.36, key: 0.8 });
const out = (place: Where, x: number, z: number, half: number, o: Partial<Look> = {}): Look => ({
  ...EXT, place, grade: { ...EXT.grade, exposure: 0.95 }, bloom: 0.32,
  keyDir: new THREE.Vector3(-0.35, 0.6, 0.65).normalize(), shadow: sh(place, x, z, half), tint: [0.92, 0.9, 1.0],
  moonSky: new THREE.Vector3(-0.28, 0.42, -0.86).normalize(), ...o,
});
export const KOBE = out('kobe', 0, -1, 12, { grade: { ...EXT.grade, exposure: 1.05 } });
export const GINZA = out('ginza', 0, -2, 12);
export const HQ = out('hq', 0, -4, 16);
