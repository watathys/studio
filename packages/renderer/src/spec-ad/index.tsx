// Spec ad: the client's product in one flowing take, on the beat of its own song. After the ads the founder collected
// (Spotify, Opal, ClickUp, Uber): one shape is always on its way to being the next, and nothing ever stands still. Flat
// things are laid in space as DOM; the few real objects there may be are drawn by studio.ts.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentType } from "react";
import { SPEC_AD_STYLE, type AdCamera, type AdLook, type CompositionProps, type HookLetter, type ShotList } from "@lore/shared";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { FootageUrls } from "../footage/FootageLayer";
import { buildTimeline } from "../timeline";
import { ElementView } from "./elements";
import { FACES } from "./fonts";
import { along, clamp, lookOf, mix, mixColor, withAlpha } from "./motion";
import { popped, Stage, type Drawn } from "./stage";
import { goesByWord } from "./text";
import { PERSPECTIVE, picturesFor, softness, theStudio } from "./studio";
import { SPEC_AD_FPS } from "../version";
import { timedMoments } from "./timing";

let ready: Promise<void> | null = null;
const loadFonts = (): Promise<void> =>
  (ready ??= Promise.all(
    Object.values(FACES).map(({ family, file, weight }) => new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, { weight }).load().then((f) => void document.fonts.add(f))),
  ).then(() => undefined));

type Props = { shotList: ShotList; hook: HookLetter; audioUrl?: string; footageUrls?: FootageUrls };

/** Everything is laid out this much larger and scaled back, so that letters stay sharp when the camera is close. */
const SHARP = 2;

/** From the stage to the picture, for one element. Each has the whole camera, so they are painted in their own order. */
const view = (c: AdCamera): string => `translate(540px, 960px) perspective(${PERSPECTIVE}px) scale3d(${c.zoom}, ${c.zoom}, ${c.zoom}) rotateZ(${c.roll}deg) rotateX(${c.tiltX}deg) rotateY(${c.tiltY}deg)`;
const place = (d: Drawn, c: AdCamera, k: number): string => {
  const own = `rotate(${d.rotate}deg) scale(${k / SHARP})`;
  if (d.el.kind === "text" && d.el.pin) return `translate(${d.x}px, ${d.y}px) ${own}`;
  const p = d.pivot;
  if (!p) return `${view(c)} translate3d(${d.x - c.x}px, ${d.y - c.y}px, ${d.lift}px) ${own}`;
  return `${view(c)} translate3d(${p.x - c.x}px, ${p.y - c.y}px, ${p.lift}px) rotateZ(${p.roll}deg) rotateY(${p.turnY}deg) rotateX(${p.turnX}deg) translate3d(${d.x - p.x}px, ${d.y - p.y}px, ${d.lift - p.lift}px) ${own}`;
};

/** How soft something is while it turns into something else, in pixels. */
const MELT_BLUR = 17;
const Item: React.FC<{ d: Drawn; camera: Required<AdCamera>; look: AdLook; urls: FootageUrls; t: number; beatS: number }> = ({ d, camera, look, urls, t, beatS }) => {
  // Words that came one by one go one by one: their text does that itself.
  const byWord = goesByWord(d.el) && !d.melted;
  const gone = byWord ? 0 : d.gone;
  const opacity = d.opacity * (1 - gone) * clamp(d.pop * 1.7);
  if (opacity < 0.004) return null;
  const k = popped(d.pop) * (1 - 0.08 * gone);
  const blend = d.el.kind === "image" && d.el.clear ? (d.el.clear === "white" ? "multiply" : "screen") : undefined;
  const pinned = d.el.kind === "text" && d.el.pin;
  // A blur in CSS is measured from its middle, a lens from edge to edge.
  const blur = gone * 14 + clamp(1 - d.pop * 1.3) * 14 + d.melted * MELT_BLUR + (pinned ? 0 : (softness(d.lift, camera) / camera.zoom) * 0.55);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: place(d, camera, k), opacity, ...(blend ? { mixBlendMode: blend } : {}), ...(blur > 0.5 ? { filter: `blur(${blur}px)${d.shine ? ` drop-shadow(0 0 ${60 * d.shine}px ${along(d.fill, 0)})` : ""}` } : {}) }}>
      <div style={{ position: "absolute", left: -d.w / 2, top: -d.h / 2, width: d.w, height: d.h, zoom: SHARP }}>
        <ElementView d={d} look={look} urls={urls} t={t} beatS={beatS} />
      </div>
    </div>
  );
};

/** From any point of the picture to past its farthest corner. */
const REACH = 2450;
const Background: React.FC<{ stage: Stage; t: number; beatS: number }> = ({ stage, t, beatS }) => {
  const { from, to, p, origin } = stage.background(t);
  const light = stage.light(t);
  const kick = Math.exp(-5.5 * ((((t / beatS) % 1) + 1) % 1));
  const paper = ([a, b]: readonly [string, string]) => `linear-gradient(180deg, ${a}, ${b})`;
  return (
    <>
      <AbsoluteFill style={{ background: origin ? paper(from) : paper([mixColor(from[0], to[0], p), mixColor(from[1], to[1], p)]) }} />
      {origin && p > 0 ? <AbsoluteFill style={{ background: paper(to), maskImage: `radial-gradient(circle at ${origin.x}px ${origin.y}px, #000 ${p * REACH - 150}px, transparent ${p * REACH}px)` }} /> : null}
      {light && light.strength > 0.01 ? (
        <div style={{ position: "absolute", left: light.x - light.size / 2, top: light.y - light.size / 2, width: light.size, height: light.size, opacity: light.strength * (0.82 + 0.18 * kick), transform: `translate(${Math.sin(t / 1.7) * 60}px, ${Math.cos(t / 2.1) * 60}px) scale(${1 + 0.05 * kick})`, background: `radial-gradient(closest-side, ${[[0, 0.62], [22, 0.5], [45, 0.29], [68, 0.11], [86, 0.025], [100, 0]].map(([at, a]) => `${along(light.color, 0).replace(/,1\)$/, `,${a})`)} ${at}%`).join(", ")})` }} />
      ) : null}
    </>
  );
};

/** All the solids that are on the stage, on one see-through picture. */
const Solids: React.FC<{ stage: Stage; t: number; share: number; of: number }> = ({ stage, t, share, of }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const count = Math.max(6, Math.ceil(picturesFor(stage.camera(t)) / of));
    theStudio().draw(ref.current!, stage, t, { count, from: share * count });
  }, [stage, t, share, of]);
  return <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};

const FINGER = 78;
const Finger: React.FC<{ stage: Stage; t: number; camera: AdCamera; color: string }> = ({ stage, t, camera, color }) => {
  const f = stage.finger(t);
  if (!f) return null;
  const spot = (size: number, style: React.CSSProperties) => (
    <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: `translate(540px, 960px) perspective(${PERSPECTIVE}px) scale(${camera.zoom}) rotateZ(${camera.roll}deg) rotateX(${camera.tiltX}deg) rotateY(${camera.tiltY}deg) translate3d(${f.x - camera.x}px, ${f.y - camera.y}px, 60px)` }}>
      <div style={{ position: "absolute", left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size, ...style }} />
    </div>
  );
  return (
    <>
      {f.ripple > 0 && f.ripple < 1 ? spot(FINGER + 200 * (1 - (1 - f.ripple) ** 3), { border: `${5 * (1 - f.ripple)}px solid ${color}`, opacity: 1 - f.ripple }) : null}
      {f.seen > 0.01 ? spot(FINGER * (1 - 0.22 * f.press), { background: withAlpha(color, 0.7 + 0.25 * f.press), border: "3px solid rgba(255,255,255,.75)", boxShadow: "0 14px 40px rgba(0,0,0,.3)", opacity: f.seen }) : null}
    </>
  );
};

/** The corners of the set get less light than its middle. */
const CORNERS = "radial-gradient(ellipse 78% 68% at 50% 46%, transparent 52%, rgba(0,0,0,.2) 125%)";
/** On a light page the same shade looks like dirt, so there is next to none. */
const cornersAt = (stage: Stage, t: number): number => {
  const { from, to, p } = stage.background(t);
  return 1 - 0.8 * mix(lookOf(from[0]).light, lookOf(to[0]).light, clamp(p));
};

const Picture: React.FC<{ stage: Stage; t: number; look: AdLook; urls: FootageUrls; beatS: number; /** Which of how many pictures laid over each other. */ share: number; of: number }> = ({ stage, t, look, urls, beatS, share, of }) => {
  const camera = stage.camera(t);
  const drawn = stage.at(t);
  const first = drawn.findIndex((d) => d.parts);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Background stage={stage} t={t} beatS={beatS} />
      {drawn.map((d, i) => (d.parts ? (i === first ? <Solids key="solids" stage={stage} t={t} share={share} of={of} /> : null) : <Item key={d.key} d={d} camera={camera} look={look} urls={urls} t={t} beatS={beatS} />))}
      <AbsoluteFill style={{ background: CORNERS, opacity: cornersAt(stage, t) }} />
      <Finger stage={stage} t={t} camera={camera} color={look.touch} />
    </AbsoluteFill>
  );
};

/** How long the shutter is open: the smear a real camera gives to fast things. */
const SHUTTER_S = 0.8 / SPEC_AD_FPS;
const PX_PER_SAMPLE = 7;
const MOST_SAMPLES = 9;

/** How many pictures to lay over each other: one while things are nearly still, more the faster they go. */
export function samplesAt(stage: Stage, t: number): number {
  const [a, b] = [stage.at(t), stage.at(t + SHUTTER_S)];
  const [c, e] = [stage.camera(t), stage.camera(t + SHUTTER_S)];
  const cameraMoves = Math.hypot(c.x - e.x, c.y - e.y) + Math.abs(c.zoom - e.zoom) * 900 + (Math.abs(c.tiltX - e.tiltX) + Math.abs(c.tiltY - e.tiltY) + Math.abs(c.roll - e.roll)) * 12;
  const fastest = a.reduce((most, d) => {
    const later = b.find((x) => x.key === d.key);
    return later && d.gone < 0.9 ? Math.max(most, Math.hypot(d.x - later.x, d.y - later.y) + (Math.abs(d.w - later.w) + Math.abs(d.h - later.h)) / 2 + Math.abs(d.rotate - later.rotate) * 4 + (Math.abs(d.turnX - later.turnX) + Math.abs(d.turnY - later.turnY)) * d.w * d.scale * 0.006 + Math.abs(d.scale - later.scale) * d.w * 0.5) : most;
  }, 0);
  return Math.max(1, Math.min(MOST_SAMPLES, Math.ceil((fastest + cameraMoves) / PX_PER_SAMPLE)));
}

const SpecAd: React.FC<Props> = ({ shotList, hook, audioUrl, footageUrls = {} }) => {
  const [handle] = useState(() => delayRender("fonts of the spec ad"));
  useEffect(() => void loadFonts().then(() => continueRender(handle), cancelRender), [handle]);
  const look = shotList.ad;
  if (!look) throw new Error("a spec ad needs the client's own look");
  const stage = useMemo(() => new Stage(timedMoments(buildTimeline(shotList, hook)), look), [shotList, hook, look]);
  const { fps } = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const beatS = 60 / look.music.bpm;
  const samples = samplesAt(stage, t);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {Array.from({ length: samples }, (_, i) => (
        // Each one over the average of those before it: together they weigh the same.
        <AbsoluteFill key={i} style={{ opacity: 1 / (i + 1) }}>
          <Picture stage={stage} t={t + (samples > 1 ? (i / samples) * SHUTTER_S : 0)} look={look} urls={footageUrls} beatS={beatS} share={i} of={samples} />
        </AbsoluteFill>
      ))}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};

export const specAd = { slug: SPEC_AD_STYLE, Composition: SpecAd as unknown as ComponentType<CompositionProps> };
