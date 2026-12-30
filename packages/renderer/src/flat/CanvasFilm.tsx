// Plays a flat style that draws on a canvas: one picture per Remotion frame, then the title and label, the captions and
// the voice-over on top. The style brings the drawer and its lettering.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import type { HookLetter, ShotList } from "@lore/shared";
import { Captions } from "../engine/captions";
import { captionsFor } from "../timeline";
import { FRAME, toScreen } from "./camera";
import { loadFlatFonts } from "./fonts";
import { easeInOut, hash, land } from "./geom";
import { castBox, flatShotIndexAt, type FlatPlan, type FlatShot } from "./plan";

export interface Drawer { frame(f: number): void; dispose(): void }
export interface Lettering { title: React.CSSProperties; label: React.CSSProperties; /** extra marks behind the title */ titleCase?: "upper"; /** where a sign without a board hangs when there is a title over it */ cardUnderTitle?: React.CSSProperties }
/** The flat styles keep people lower than the 3D ones, so captions sit lower too. */
export const FLAT_CAPTION_Y = 0.787;

export interface CanvasFilmProps {
  plan: FlatPlan;
  shotList: ShotList;
  hook: HookLetter;
  audioUrl?: string;
  make: (canvas: HTMLCanvasElement, plan: FlatPlan) => Drawer;
  lettering: Lettering;
}

const labelSpot = (s: FlatShot, t: number): { x: number; y: number } => {
  const lead = s.cast[0];
  if (!lead) return { x: FRAME.w / 2, y: FRAME.h * 0.3 };
  const b = castBox(lead, t - s.a);
  const [x, y] = toScreen(s.cam(t), b.x + b.w / 2, b.y - lead.h * 0.07); // clear of a hat
  return { x: Math.min(FRAME.w - 200, Math.max(200, x)), y: Math.max(250, y - 24) };
};

/** A thing that slaps on at `s` seconds and then hangs there, never quite still. */
export const slap = (s: number, n: number): React.CSSProperties => ({
  display: "inline-block", opacity: s < 0 ? 0 : 1,
  transform: `translateY(${(5 * Math.sin(s * 3 + n)).toFixed(2)}px) rotate(${((hash(n, 4) - 0.5) * 34 * land(s, 0.4) + 0.9 * Math.sin(s * 2.2 + n * 2)).toFixed(2)}deg) scale(${(1 + 1.3 * land(s, 0.32)).toFixed(3)})`,
});

/** In a peaceful film words come up softly and hang still. */
export const fadeUp = (s: number): React.CSSProperties => {
  const k = easeInOut(s / 0.7);
  return { display: "inline-block", opacity: k, transform: `translateY(${(16 * (1 - k)).toFixed(2)}px)` };
};

export function Overlays({ plan, lettering }: { plan: FlatPlan; lettering: Lettering }) {
  const f = useCurrentFrame();
  const shot = plan.shots[flatShotIndexAt(plan, f)];
  if (!shot) return null;
  const s = (f - shot.placed.a) / plan.fps - 0.12;
  const calm = plan.pace !== "lively";
  const spot = shot.label ? labelSpot(shot, f / plan.fps) : null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {shot.title && <div style={{ position: "absolute", left: "7%", right: "7%", top: "9%", textAlign: "center", fontSize: 98, lineHeight: 1.05, ...lettering.title }}>{shot.title.split(" ").map((w, i, all) => <React.Fragment key={i}><span style={calm ? fadeUp(s - i * 0.2) : slap(s - i * 0.13, i)}>{w}</span>{i < all.length - 1 ? " " : ""}</React.Fragment>)}</div>}
      {shot.sign && !shot.set.board && <div style={{ position: "absolute", left: "50%", top: "19%", transform: "translateX(-50%)", padding: "16px 40px", fontSize: 66, lineHeight: 1.1, textAlign: "center", maxWidth: "82%", boxSizing: "border-box", width: "max-content", ...lettering.label, ...(shot.title ? lettering.cardUnderTitle : null), ...(calm ? { opacity: easeInOut(s / 0.7) } : { rotate: `${(6 * land(s, 0.4)).toFixed(2)}deg`, scale: (1 + 0.9 * land(s, 0.34)).toFixed(3), opacity: s < 0 ? 0 : 1 }) }}>{shot.sign}</div>}
      {spot && <div style={{ position: "absolute", left: spot.x, top: spot.y, transform: "translate(-50%, -100%)", padding: "8px 28px", fontSize: 52, whiteSpace: "nowrap", ...lettering.label, ...(calm ? { rotate: "-2deg", opacity: easeInOut((s - 0.5) / 0.7) } : { rotate: `${(-3 + 14 * land(s - 0.3, 0.4)).toFixed(2)}deg`, scale: (1 + 1.1 * land(s - 0.3, 0.34)).toFixed(3), opacity: s < 0.3 ? 0 : 1 }) }}>{shot.label}</div>}
    </AbsoluteFill>
  );
}

export function CanvasFilm({ plan, shotList, hook, audioUrl, make, lettering }: CanvasFilmProps) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [init] = useState(() => delayRender("Setting up the flat film"));
  const first = useRef(true);
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);

  useEffect(() => {
    let made: Drawer | null = null;
    let gone = false;
    loadFlatFonts()
      .then(() => {
        if (gone || !canvas.current) return;
        made = make(canvas.current, plan);
        setDrawer(made);
      })
      .catch((err: unknown) => cancelRender(err));
    return () => {
      gone = true;
      made?.dispose();
    };
  }, [plan, make]);

  useLayoutEffect(() => {
    if (!drawer) return;
    const h = delayRender(`flat frame ${frame}`);
    try {
      drawer.frame(frame);
    } catch (err) {
      cancelRender(err);
    }
    continueRender(h);
    if (first.current) {
      first.current = false;
      continueRender(init);
    }
  }, [drawer, frame, init]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={canvas} width={FRAME.w} height={FRAME.h} style={{ width, height }} />
      <Overlays plan={plan} lettering={lettering} />
      {words.length > 0 && <Captions words={words} style={{ y: FLAT_CAPTION_Y, ...shotList.captionStyle }} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
}
