// Paper diorama: a model landscape of paper on a table, filmed with a long lens from above. The seasons go over it, things rise and fall.
import type { LookBase } from '../core/look';

export const LOOK: LookBase = {
  slug: 'paper-diorama', hold: 1,
  fonts: [['Montserrat', 'montserrat-latin-800-normal.woff2', '800'], ['Fredoka', 'fredoka-latin-600-normal.woff2', '600']],
  captions: { words: 2, minHold: 0.4, y: 0.748, lead: 0.1, font: 'Montserrat', weight: 800, size: 82, color: '#ffffff', stroke: 15, strokeColor: '#0b0a0c', shadow: '0px 5px 12px rgba(0,0,0,0.5)' },
};
export { playValley, type Move, type Place, type Shot, type Valley } from './valley';
export { ROOM, type Land, type Folk, type Draw } from './parts/land';
export type { Cue, Mood, Pose } from './parts/act';
export type { SeasonId } from './parts/seasons';
export { Kit, type Ink } from './parts/kit';
export { awning, bench, bunting, chair, crate, disc, heldKit, ink, lamp, parasol, placedKit, potted, shelves, sofa, table, turned, tyre } from './parts/things';
