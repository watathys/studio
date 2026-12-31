import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FILMS } from './films';
import { FilmEngine } from './types';
import { Captions } from './Captions';
import { SpeedLines } from './SpeedLines';
import { clock } from './core/gl';
import type { LookBase, LookFont } from './core/look';
import { loadPictures } from './core/pictures';
import { LOOK as PICKED } from './look';

const LOOK: LookBase & { painter?: unknown } = PICKED;

export interface FilmProps {
  film: string; // a FilmDef id
  quality: number; // 0: one subframe per frame (stills, previews); 1: each shot's motion blur
  scale: number; // render scale (0.5 for quick drafts; measure at 1)
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

const FONTS: readonly LookFont[] = [['Inter', 'Inter-Bold.ttf', '700'], ['Inter', 'Inter-Black.ttf', '900'], ['CapSans', 'ArchivoBlack-Regular.ttf', '900']];
let fontsReady: Promise<void> | null = null;
/** Open fonts only (SIL OFL, licences in public/fonts): Inter for in-world text, Archivo Black for captions, and what the look adds. */
export function loadFonts() {
  if (!fontsReady) {
    const kinds = { ttf: 'truetype', woff2: 'woff2' } as const;
    const faces = [...FONTS, ...(LOOK.fonts ?? [])].map(([family, file, weight, style]) =>
      new FontFace(family, `url(${staticFile(`fonts/${file}`)}) format('${kinds[file.split('.').pop() as keyof typeof kinds]}')`, { weight, style: style ?? 'normal' }));
    fontsReady = Promise.all(faces.map((f) => f.load())).then((fs) => {
      for (const f of fs) (document.fonts as unknown as { add: (f: FontFace) => void }).add(f);
    });
  }
  return fontsReady;
}

export const FilmPlayer: React.FC<FilmProps> = ({ film: id, quality, scale, captions, audio, thumbCam }) => {
  const film = FILMS.find((f) => f.id === id);
  if (!film) throw new Error(`No film "${id}" in src/films/index.ts`);
  // a thumbnail's own camera ({ pos, tgt, fov }), read by an engine's renderShot if it supports one
  (globalThis as { __thumbCam?: unknown }).__thumbCam = thumbCam ?? null;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<FilmEngine | null>(null);
  const [init] = useState(() => delayRender(`Building ${id}`));
  const first = useRef(true);

  useEffect(() => {
    let e: FilmEngine | null = null;
    Promise.all([loadFonts(), loadPictures()])
      .then(() => film.create(canvas.current!, { width, height, scale }))
      .then((x) => {
        e = x;
        setEngine(x);
      })
      .catch((err) => cancelRender(err));
    return () => e?.dispose();
  }, [film, width, height, scale]);

  useLayoutEffect(() => {
    if (!engine) return;
    const h = delayRender(`frame ${frame}`);
    try {
      // a hand-made look holds each drawing for a few frames, and has no camera shutter
      const drawing = Math.floor(frame / LOOK.hold);
      Object.assign(clock, { t: (drawing * LOOK.hold) / fps, drawing });
      engine.frame(clock.t, fps, LOOK.painter ? 0 : quality);
    } catch (err) {
      cancelRender(err);
    }
    continueRender(h);
    if (first.current) {
      first.current = false;
      continueRender(init);
    }
  }, [engine, frame, fps, quality, init]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <canvas ref={canvas} width={width} height={height} style={{ width, height }} />
      {film.clip && frame < Math.round(film.clip.seconds * fps) + 3 ? <Clip clip={film.clip} t={frame / fps} /> : null}
      <SpeedLines bursts={film.bursts ?? []} />
      {captions && LOOK.captions !== false ? <Captions words={film.words} style={{ ...LOOK.captions, ...film.captions }} /> : null}
      {audio && film.voice ? <Audio src={staticFile(film.voice)} /> : null}
    </AbsoluteFill>
  );
};

/** the opening footage, over the 3D; it fades into the same picture on the 3D screen in 3 frames */
const Clip: React.FC<{ clip: NonNullable<(typeof FILMS)[number]['clip']>; t: number }> = ({ clip, t }) => {
  const { width } = useVideoConfig();
  const opacity = Math.max(0, Math.min(1, 1 - (t - clip.seconds) / 0.1));
  const style: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };
  return (
    <AbsoluteFill style={{ opacity }}>
      {clip.video && t < clip.seconds ? <OffthreadVideo src={staticFile(clip.video)} muted style={style} /> : <Img src={staticFile(clip.still)} style={style} />}
      {clip.credit ? (
        <div style={{ position: 'absolute', top: '9%', width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: width * 0.034, color: '#fff', textShadow: `0 0 ${width * 0.008}px rgba(0,0,0,0.9), 0 ${width * 0.002}px ${width * 0.004}px rgba(0,0,0,0.9)` }}>{clip.credit}</div>
      ) : null}
    </AbsoluteFill>
  );
};
