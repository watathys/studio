import { FilmDef } from '../types';
import { film } from './film';

// One film per build. Its id must stay 'Film': the renderer asks for it by that name.
export const FILMS: FilmDef[] = [film];
