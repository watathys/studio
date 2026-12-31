// Style Short: the engine's own picture. Inked sticks with paper-white heads in lit 3D rooms, with motion blur.
import type { LookDef } from '../engine/style';

export const LOOK: LookDef = {
  slug: 'style-short', hold: 1, ink: 1, bloom: 1, blurFar: 1, painter: null,
  people: {
    ink: '#141016', outline: 'ink', line: 1, limbs: 'stick', stick: 18, hand: 'ink', skin: null, features: null, shoe: '#141016', shoeSize: 1, head: 1, nose: false,
    eye: { kind: 'dot', w: 1, h: 1 },
  },
};
