// A finished film, as an example of the shape. Captions come up on each word's real start.
import { FilmDef } from '../../types';
import { DURATION, Film, WORDS } from './film';

export const film: FilmDef = { id: 'Film', duration: DURATION, words: WORDS, bursts: [], captions: { lead: -0.01 }, create: async (canvas, o) => Film.create(canvas, o) };
