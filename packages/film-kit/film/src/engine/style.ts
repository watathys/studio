// What a look is, to the engine. A film's scenes, people and camera are the same machinery in every look; the look decides
// how a finished frame is painted (src/look/): with oil and a knife, as washes on paper, as a cut block. A look gets the
// graded picture of the frame plus what the scene knows about it (depth, normals, unlit colours), and draws the canvas.
import * as THREE from 'three';
import type { PeopleLook } from './people';
import type { LookBase } from '../core/look';
export { clock, LIB, Pass, quadVert, target } from '../core/gl';

/** One picture to paint. All textures are W x H; uv (0, 0) is the bottom left. */
export interface Frame {
  /** the lit, graded picture in display (sRGB) values */
  pic: THREE.Texture;
  /** the same picture without light: every surface's own colour, display values (only if the look asks for `flat`) */
  flat: THREE.Texture | null;
  /** the view-space normals (rgb) and the depth, of the shot, and in a dissolve of the shot coming in */
  normal: [THREE.Texture, THREE.Texture];
  depth: [THREE.Texture, THREE.Texture];
  /** 0..1: how far a dissolve has got (0 = one shot only) */
  mix: number;
  /** seconds in the film, and the number of the drawing (it stays the same while a drawing is held) */
  t: number;
  drawing: number;
  /** how far the picture has moved under the camera since the shot began, in pixels (y up): marks that lie on the canvas
   *  (strokes, grain, hatching) move with it, or they look like dirt on the lens */
  drift: THREE.Vector2;
  /** 0..1: how much of a night the shot is (the film's lights say so) */
  night: number;
}

export interface Painter {
  paint(frame: Frame, to: THREE.WebGLRenderTarget | null): void;
  dispose?(): void;
}

export interface LookDef extends LookBase {
  /** how people are drawn */
  people: PeopleLook;
  /** wants the unlit colours too (one more pass over the scene) */
  flat?: boolean;
  /** multiplies the shots' own settings: 0 turns a thing off */
  ink: number;
  bloom: number;
  blurFar: number;
  /** null: the engine's picture as it is */
  painter: ((r: THREE.WebGLRenderer, W: number, H: number) => Painter) | null;
}
