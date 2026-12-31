// A place in the land: where its middle is, and the path or the floor nothing may grow on.

/** Metres between the middles of two places. */
export const STEP = 6.6;
export interface Path { /** where it crosses the middle, metres from the left or right */ x: number; /** 0 runs straight away from us, 1.5 runs across the picture */ turn: number; /** how wide */ w: number }
export interface Station {
  x: number; z: number; seed: number;
  path?: Path;
  /** half its width, and its back and front edge: no grass grows there */
  floor?: readonly [number, number, number];
  /** the line people stand on: the grass in front of it stays low */
  feet: number;
}
