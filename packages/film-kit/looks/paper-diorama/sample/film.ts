// The sample: a valley with a fence through it, and the spring it fell.
import { talk } from '../../flat/talk';
import { LOOK, playValley, type Folk, type Place, type Shot } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['One fence cut this valley in two.', 0.15, 2.3], ['For forty winters,', 2.9, 4], ['nobody crossed.', 4.1, 5.1], ['Then one spring,', 5.5, 6.4], ['it fell.', 6.5, 7.1], ['And somebody said hello.', 7.7, 9.3]]);

const GUARD: Folk = { skin: '#ffd2b0', hair: '#e9e4dc', hairStyle: 'bald', hat: 'fedora', hatColor: '#33415c', outfit: 'suit', top: '#3f5fa8', under: '#ffffff', legs: '#33415c', tie: '#ffc93c', width: 1.16, tall: 1.78 };
const ANN: Folk = { skin: '#e8a878', hair: '#3a2430', hairStyle: 'bob', outfit: 'dress', top: '#e5484d', under: '#fff6e0', legs: '#2c6e8f', shoes: '#2c6e8f', tall: 1.63 };
const SAM: Folk = { skin: '#a86c46', hair: '#2b2233', hairStyle: 'curly', outfit: 'shirt', top: '#7a5bd0', under: '#fff6e0', legs: '#33415c', glasses: true };
/** the second the fence and the towers go down */
const FALL = 6.1;

const VALLEY: Place = {
  seed: 23, path: { x: 1.3, turn: 0.42, w: 2.3 }, feet: 1,
  build(l) {
    l.tower(-2.35, -4.7, { turn: 0.2, down: FALL + 0.5 }); l.tower(-0.75, -7.3, { turn: 0.12, down: FALL + 0.7 });
    l.fence(l.beside(-1), { down: FALL }); l.fence(l.beside(1), { down: FALL + 0.15 });
    l.deer(-2.3, -1.3, { faces: 1 }); l.deer(-1.1, -2.5, { faces: 1, antlers: true }); l.deer(-2.6, -3.3, { faces: -1, fawn: true });
    l.person(GUARD, 2.05, -1.7, { down: 7.8, cues: [{ at: 0, face: 'deadpan', to: [0.35, 1.05], pace: 1.2 }, { at: 2.7, do: 'hips', turn: 0 }, { at: 4.1, do: 'chin', face: 'thinking', turn: -1 }, { at: 5.2, do: 'rest', face: 'neutral', to: [3.4, -4.7], pace: 1.7 }] });
    l.person(ANN, -1.7, 0.7, { up: 6.3, hand: 'right', cues: [{ at: 0, face: 'happy', turn: 1 }, { at: 6.7, to: [0.25, 0.95], pace: 1.35 }, { at: 8.25, do: 'raise', face: 'joy', turn: 1 }] });
    l.person(SAM, 2.9, 0.6, { up: 6.4, hand: 'left', cues: [{ at: 0, face: 'happy', turn: -1 }, { at: 6.8, to: [1.22, 1], pace: 1.3 }, { at: 8.3, do: 'raise', face: 'happy', turn: -1 }] });
    for (const [x, z, h] of [[-3.3, -7.6, 3.5], [-2.5, -9.6, 3.7], [-1.2, -11.8, 3.4]] as const) l.fir(x, z, h);
    l.tree(-3.6, -11.2, 2.9); l.tree(-1.9, -8.2, 2.7); l.woods();
  },
};
const shots: readonly Shot[] = [
  { a: 0, place: 0, at: [0, 1, -1.4], span: 12, up: 0.64, round: 0.2, move: 'push' },
  { a: 2.5, place: 0, at: [0.45, 0.95, 0.8], span: 5.4, up: 0.56, round: 0.2, move: 'orbit', glide: 1.3 },
  { a: 5.3, place: 0, at: [0.2, 1, -0.9], span: 9.6, up: 0.6, round: 0.12, move: 'pull_out', glide: 1.2 },
  { a: 7.3, place: 0, at: [0.74, 0.85, 1], span: 5, up: 0.5, round: 0.05, move: 'push', glide: 1.4 },
];
export const film: FilmDef = {
  id: 'Film', duration: 10, words,
  create: (canvas, o) => playValley(canvas, o, { style: LOOK, words, places: [VALLEY], shots, seasons: [[0, 'autumn'], [2.45, 'winter', 1.3], [5.4, 'summer', 1.6]], birds: [6.3] }),
};
