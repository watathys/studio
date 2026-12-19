// <StyleShortFilm>: draws a style-short plan on its own WebGL canvas (the engine is plain three.js with its own passes,
// not a ThreeCanvas), one Remotion frame at a time, then lays on the title / label text, a sign card for sets with no
// board, the captions from the shot list, and the voice-over.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { HookLetter, ShotList } from "@lore/shared";
import { Captions } from "../engine/captions";
import { FRAME_H, FRAME_W, projectView } from "../hitmap";
import { captionsFor } from "../timeline";
import type { ScenePlan } from "../types";
import { Film } from "./film";
import { shotIndexAt, type Plan } from "./plan";

let fontsReady: Promise<void> | null = null;
/** Open fonts only (SIL OFL, licences in public/fonts): Inter for in-world text, Archivo Black for cards. */
export function loadFonts(): Promise<void> {
  if (!fontsReady) {
    const faces = [
      new FontFace("Inter", `url(${staticFile("fonts/Inter-Bold.ttf")}) format("truetype")`, { weight: "700" }),
      new FontFace("Inter", `url(${staticFile("fonts/Inter-Black.ttf")}) format("truetype")`, { weight: "900" }),
      new FontFace("CapSans", `url(${staticFile("fonts/ArchivoBlack-Regular.ttf")}) format("truetype")`, { weight: "900" }),
    ];
    fontsReady = Promise.all(faces.map((f) => f.load())).then((fs) => {
      for (const f of fs) document.fonts.add(f);
    });
  }
  return fontsReady;
}

const FONT = `CapSans, "Arial Black", sans-serif`;
const STROKE = { WebkitTextStroke: "9px #080606", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.45)" } as const;

const Overlays: React.FC<{ plan: Plan; scene: ScenePlan }> = ({ plan, scene }) => {
  const f = useCurrentFrame();
  const shot = plan.shots[shotIndexAt(plan, f)];
  if (!shot) return null;
  const card = shot.sign && !shot.set.board ? shot.sign : null;
  let target: { x: number; y: number } | null = null;
  if (shot.label) {
    const objs = projectView(scene.viewAt(Math.min(f, scene.totalFrames - 1))).objects;
    const o = objs.filter((x) => x.kind === "character").sort((a, b) => a.depth - b.depth)[0] ?? objs[0];
    if (o) target = { x: o.box.x + o.box.w / 2, y: Math.max(40, o.box.y - 24) };
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {shot.title && (
        <div style={{ position: "absolute", left: "7%", right: "7%", top: "9%", textAlign: "center", fontFamily: FONT, fontSize: 92, lineHeight: 1.1, color: "#FCFCFA", ...STROKE }}>{shot.title}</div>
      )}
      {card && (
        <div style={{ position: "absolute", left: "50%", top: "11%", transform: "translateX(-50%) rotate(-2deg)", background: "#1e1a22", color: "#fbf2dc", border: "10px solid #8a6038", borderRadius: 18, padding: "22px 40px",
          fontFamily: FONT, fontSize: 70, lineHeight: 1.1, textAlign: "center", maxWidth: "80%", boxShadow: "0 14px 0 rgba(8,6,6,.35)" }}>{card}</div>
      )}
      {shot.label && (
        <div style={{ position: "absolute", left: target?.x ?? FRAME_W / 2, top: target?.y ?? FRAME_H * 0.3, transform: "translate(-50%, -100%)", background: "#fffdf4", color: "#241726", border: "6px solid #241726",
          borderRadius: 22, padding: "10px 26px", fontFamily: FONT, fontSize: 52, whiteSpace: "nowrap", boxShadow: "0 8px 0 rgba(36,23,38,.35)" }}>{shot.label}</div>
      )}
    </AbsoluteFill>
  );
};

export interface StyleShortFilmProps {
  plan: Plan;
  scene: ScenePlan;
  shotList: ShotList;
  hook: HookLetter;
  audioUrl?: string;
  /** 0: one subframe a frame (stills, previews); 1: each shot's motion blur (final renders) */
  quality?: number;
}

export const StyleShortFilm: React.FC<StyleShortFilmProps> = ({ plan, scene, shotList, hook, audioUrl, quality = 1 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [film, setFilm] = useState<Film | null>(null);
  const [init] = useState(() => delayRender("Building the style-short film"));
  const first = useRef(true);
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);

  useEffect(() => {
    let made: Film | null = null;
    loadFonts()
      .then(() => {
        made = new Film(canvas.current!, { width, height, scale: 1 }, plan);
        setFilm(made);
      })
      .catch((err: unknown) => cancelRender(err));
    return () => made?.dispose();
  }, [plan, width, height]);

  useLayoutEffect(() => {
    if (!film) return;
    const h = delayRender(`style-short frame ${frame}`);
    try {
      film.frame(frame / fps, fps, quality);
    } catch (err) {
      cancelRender(err);
    }
    continueRender(h);
    if (first.current) {
      first.current = false;
      continueRender(init);
    }
  }, [film, frame, fps, quality, init]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={canvas} width={width} height={height} style={{ width, height }} />
      <Overlays plan={plan} scene={scene} />
      {words.length > 0 && <Captions words={words} style={shotList.captionStyle} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};
