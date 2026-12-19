// A place's sign board: the surface a shot's `sign` text is written on (a whiteboard, a wall screen, a chalk board, a
// poster, letters on a wall). Self-lit like the kits' signs, so it reads in any light. It redraws only when the words
// change. With no words it shows its fallback (a shop's own name), or the board blank (a clean whiteboard, a dark screen).
import * as THREE from 'three';

export type BoardKind = 'white' | 'screen' | 'slate' | 'chalk' | 'poster' | 'letters' | 'banner';

export interface SignBoard {
  set: (words: string | null) => void;
  mesh: THREE.Mesh;
}

interface Ink {
  bg: string | null;
  frame?: string;
  frameW?: number;
  color: string;
  font: string;
  weight: number;
}

const INK: Record<BoardKind, Ink> = {
  white: { bg: '#f4f4f6', frame: '#9a9aa4', frameW: 0.012, color: '#1d3f8a', font: 'Inter', weight: 900 },
  screen: { bg: '#10141e', color: '#ffffff', font: 'Inter', weight: 900 },
  slate: { bg: '#1e1a22', frame: '#8a6038', frameW: 0.02, color: '#fbf2dc', font: 'Inter', weight: 900 },
  chalk: { bg: '#24302a', frame: '#6a4a30', frameW: 0.03, color: '#ecece2', font: 'Inter', weight: 700 },
  poster: { bg: '#1a1a2a', color: '#f2c230', font: 'Inter', weight: 900 },
  letters: { bg: '#2a1a12', color: '#fbf6ea', font: 'Inter', weight: 900 },
  banner: { bg: '#f26522', color: '#ffffff', font: 'Inter', weight: 900 },
};

/** Words wrapped to at most 3 lines, as large as fit the board. */
function drawWords(c: CanvasRenderingContext2D, W: number, H: number, words: string, ink: Ink) {
  const pad = Math.min(W, H) * 0.12;
  const maxW = W - 2 * pad;
  const maxH = H - 2 * pad;
  const tokens = words.trim().split(/\s+/);
  let best = { size: 8, lines: [words] };
  for (let size = Math.floor(maxH); size >= 8; size -= 2) {
    c.font = `${ink.weight} ${size}px ${ink.font}`;
    const lines: string[] = [];
    let cur = '';
    for (const t of tokens) {
      const next = cur ? `${cur} ${t}` : t;
      if (c.measureText(next).width <= maxW || !cur) cur = next;
      else {
        lines.push(cur);
        cur = t;
      }
    }
    if (cur) lines.push(cur);
    const fits = lines.length <= 3 && lines.every((l) => c.measureText(l).width <= maxW) && lines.length * size * 1.15 <= maxH;
    if (fits) {
      best = { size, lines };
      break;
    }
  }
  c.font = `${ink.weight} ${best.size}px ${ink.font}`;
  c.fillStyle = ink.color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const lh = best.size * 1.15;
  const y0 = H / 2 - ((best.lines.length - 1) * lh) / 2;
  best.lines.forEach((l, i) => c.fillText(l, W / 2, y0 + i * lh));
}

/** A board of w x h metres at (x, y, z) in `parent`, turned ry about y, facing +z before the turn. */
export function textBoard(parent: THREE.Object3D, kind: BoardKind, w: number, h: number, x: number, y: number, z: number, ry = 0, glow = 1, fallback: string | null = null): SignBoard {
  const px = Math.min(420, Math.round(1600 / Math.max(w, h)));
  const W = Math.round(w * px);
  const H = Math.round(h * px);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const ink = INK[kind];
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(glow, glow, glow), transparent: ink.bg === null });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.receiveShadow = true;
  parent.add(mesh);
  let last: string | null | undefined;
  const set = (given: string | null) => {
    const words = given ?? fallback;
    if (words === last) return;
    last = words;
    c.clearRect(0, 0, W, H);
    if (ink.bg) {
      c.fillStyle = ink.bg;
      c.fillRect(0, 0, W, H);
    }
    if (ink.frame && ink.frameW) {
      c.strokeStyle = ink.frame;
      c.lineWidth = Math.max(4, W * ink.frameW);
      c.strokeRect(0, 0, W, H);
    }
    if (kind === 'screen') {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(90,120,200,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (words) drawWords(c, W, H, words, ink);
    tex.needsUpdate = true;
  };
  set(null);
  return { set, mesh };
}
