import type { LookDef } from '../engine/style';
import { impasto } from './paint';

export const LOOK: LookDef = {
  slug: 'impasto', hold: 2, ink: 0, bloom: 0.5, blurFar: 0.5, painter: impasto,
  people: { ink: '#241c22', outline: 'self', line: 0.7, limbs: 'dressed', stick: 18, hand: 'skin', skin: '#cf8a5e', features: null, shoe: '#4a2a22', shoeSize: 1.1, head: 0.9, nose: true, eye: { kind: 'dot', w: 0.95, h: 0.95 } },
};
