// Plays paper pop-up: the 3D paper film on its own canvas, then title, tag, captions and voice-over on top.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, getRemotionEnvironment, useCurrentFrame, useVideoConfig } from "remotion";
import type { HookLetter, ShotList } from "@lore/shared";
import { Captions } from "../engine/captions";
import { FLAT_CAPTION_Y, fadeUp } from "../flat/CanvasFilm";
import { loadFlatFonts, ROUND } from "../flat/fonts";
import { easeInOut } from "../flat/geom";
import { FRAME_H, FRAME_W, projectView } from "../hitmap";
import { captionsFor } from "../timeline";
import type { ScenePlan } from "../types";
import { paperShotIndexAt, type PaperPlan } from "./plan";
import { PaperFilm } from "./stage/film";

const FONT = { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600 } as const;
const CARD = { ...FONT, color: "#4a2416", background: "#f6ead0", border: "4px solid #fffaf0", outline: "2px solid rgba(74,36,22,0.35)", borderRadius: 6, boxShadow: "6px 10px 14px rgba(40,24,10,0.45)" } as const;

function Overlays({ plan, scene }: { plan: PaperPlan; scene: ScenePlan }) {
  const f = useCurrentFrame();
  const shot = plan.shots[paperShotIndexAt(plan, f)];
  if (!shot) return null;
  const s = f / plan.fps - shot.a - 0.15;
  const card = shot.sign && !shot.station.place.board ? shot.sign : null;
  const who = shot.label ? projectView(scene.viewAt(Math.min(f, scene.totalFrames - 1))).objects.find((o) => o.kind === "character") : undefined;
  const spot = who ? { x: Math.min(FRAME_W - 200, Math.max(200, who.box.x + who.box.w / 2)), y: Math.max(230, who.box.y - 34) } : { x: FRAME_W / 2, y: FRAME_H * 0.3 };
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {shot.title && <div style={{ position: "absolute", left: "7%", right: "7%", top: "9%", textAlign: "center", fontSize: 108, lineHeight: 1.05, ...FONT, color: "#fff6df", WebkitTextStroke: "16px #4a2416", paintOrder: "stroke fill", filter: "drop-shadow(5px 9px 8px rgba(40,24,10,0.5))" }}>{shot.title.split(" ").map((w, i, all) => <React.Fragment key={i}><span style={fadeUp(s - i * 0.18)}>{w}</span>{i < all.length - 1 ? " " : ""}</React.Fragment>)}</div>}
      {card && <div style={{ position: "absolute", left: "50%", top: "13%", transform: "translateX(-50%) rotate(-1.5deg)", padding: "18px 42px", fontSize: 70, lineHeight: 1.1, textAlign: "center", maxWidth: "82%", boxSizing: "border-box", width: "max-content", ...CARD, opacity: easeInOut(s / 0.7) }}>{card}</div>}
      {shot.label && <div style={{ position: "absolute", left: spot.x, top: spot.y, transform: "translate(-50%, -100%) rotate(-2deg)", padding: "8px 28px", fontSize: 50, whiteSpace: "nowrap", ...CARD, opacity: easeInOut((s - 0.7) / 0.6) }}>{shot.label}</div>}
    </AbsoluteFill>
  );
}

export interface PaperFilmProps { plan: PaperPlan; scene: ScenePlan; shotList: ShotList; hook: HookLetter; audioUrl?: string; /** pictures averaged into each frame; by default as many as the machine can take */ samples?: number }

export function PaperPopUpFilm({ plan, scene, shotList, hook, audioUrl, samples }: PaperFilmProps) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [film, setFilm] = useState<PaperFilm | null>(null);
  const [init] = useState(() => delayRender("Folding the paper world"));
  const first = useRef(true);
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);

  useEffect(() => {
    let made: PaperFilm | null = null;
    let gone = false;
    loadFlatFonts()
      .then(() => {
        if (gone || !canvas.current) return;
        made = new PaperFilm(canvas.current, plan, { w: width, h: height });
        setFilm(made);
      })
      .catch((err: unknown) => cancelRender(err));
    return () => {
      gone = true;
      made?.dispose();
    };
  }, [plan, width, height]);

  useLayoutEffect(() => {
    if (!film) return;
    const h = delayRender(`paper frame ${frame}`);
    try {
      film.frame(frame, samples ?? film.samples(getRemotionEnvironment().isRendering));
    } catch (err) {
      cancelRender(err);
    }
    continueRender(h);
    if (first.current) {
      first.current = false;
      continueRender(init);
    }
  }, [film, frame, samples, init]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#3c3a1c" }}>
      <canvas ref={canvas} width={width} height={height} style={{ width, height }} />
      <Overlays plan={plan} scene={scene} />
      {words.length > 0 && <Captions words={words} style={{ y: FLAT_CAPTION_Y, ...shotList.captionStyle }} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
}
