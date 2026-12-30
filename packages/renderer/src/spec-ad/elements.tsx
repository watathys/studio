// What can stand on the stage of a spec ad: cards, words, icons, and the few shapes every product is made of.
import React from "react";
import type { AdCut, AdElement, AdLook } from "@lore/shared";
import { Freeze, Img, OffthreadVideo, useVideoConfig } from "remotion";
import type { FootageUrls } from "../footage/FootageLayer";
import { ICONS } from "./icons";
import { along, clamp, css, easeOut, spring, SPRINGS, withAlpha, type Gradient } from "./motion";
import type { Drawn } from "./stage";
import { TextElementView } from "./text";

type Of<K extends AdElement["kind"]> = Extract<AdElement, { kind: K }>;
type ViewProps<K extends AdElement["kind"]> = { el: Of<K>; d: Drawn; still: boolean };

/** Soft, and from far above: the closer the light, the cheaper it looks. */
const shadowOf = (el: Of<"box">): string | undefined => {
  const parts = [
    ...(el.shadow ? [`0 ${Math.round(10 * el.shadow)}px ${Math.round(24 * el.shadow)}px rgba(8,10,18,${0.1 * el.shadow})`, `0 ${Math.round(46 * el.shadow)}px ${Math.round(110 * el.shadow)}px rgba(8,10,18,${0.24 * el.shadow})`] : []),
    ...(el.glow ? [`0 0 70px ${withAlpha(el.glow, 0.45)}`, `0 0 200px ${withAlpha(el.glow, 0.35)}`] : []),
  ];
  return parts.length ? parts.join(", ") : undefined;
};

/** A light that goes once around the edge while the thing is here, soft and sharp at once. */
const Trace: React.FC<{ color: string; d: Drawn }> = ({ color, d }) => {
  const radius = Math.min(d.radius, d.w / 2, d.h / 2);
  const width = Math.max(5, Math.min(d.w, d.h) * 0.035);
  const done = easeInOut(d.since / Math.max(0.6, Math.min(d.stays, TRACE_MOST_S) - 0.25));
  const line = (stroke: number, style: React.CSSProperties) => <rect x={0} y={0} width={d.w} height={d.h} rx={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" pathLength={1} strokeDasharray={`${done} 1.2`} style={style} />;
  return (
    <svg width={d.w} height={d.h} style={{ position: "absolute", inset: 0, overflow: "visible", opacity: clamp(done * 20) }}>
      {line(width * 3.2, { filter: `blur(${width * 2.4}px)`, opacity: 0.6 })}
      {line(width, {})}
    </svg>
  );
};
const TRACE_MOST_S = 2.4;
const easeInOut = (u: number) => { const p = clamp(u); return p * p * (3 - 2 * p); };

const BoxView: React.FC<ViewProps<"box">> = ({ el, d }) => (
  <>
  <div style={{ width: "100%", height: "100%", borderRadius: Math.min(d.radius, d.w / 2, d.h / 2), background: css(d.fill), boxShadow: [shadowOf(el), d.stroke > 0.2 ? `inset 0 0 0 ${d.stroke}px ${along(d.edge, 0)}` : ""].filter(Boolean).join(", ") || undefined, ...(el.glass ? { backdropFilter: "blur(34px) saturate(1.3)", boxShadow: [shadowOf(el), "inset 0 2px 0 rgba(255,255,255,.55)", "inset 0 0 0 2px rgba(255,255,255,.16)"].filter(Boolean).join(", ") } : {}) }} />
  {el.trace ? <Trace color={el.trace} d={d} /> : null}
  </>
);

const DRAW_S = 0.36;
const IconView: React.FC<ViewProps<"icon">> = ({ el, d, still }) => {
  const shapes = ICONS[el.name];
  if (!shapes) throw new Error(`there is no icon "${el.name}"`);
  const drawn = still ? 1 : easeOut(d.since, 0.04, DRAW_S);
  const color = along(d.fill, 0);
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill={el.solid ? color : "none"} stroke={color} strokeWidth={el.stroke ?? 2} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", overflow: "visible" }}>
      {shapes.map(([Tag, attributes], i) => React.createElement(Tag, { key: i, ...attributes, ...(drawn < 1 ? { pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - drawn } : {}) }))}
    </svg>
  );
};

let gradients = 0;
const useGradientId = () => React.useState(() => `ad-fill-${gradients++}`)[0];
/** For what is drawn as SVG: a gradient lies over the whole shape. */
const SvgFill: React.FC<{ id: string; fill: Gradient }> = ({ id, fill }) => {
  const turn = ((fill.angle - 90) * Math.PI) / 180;
  const [x, y] = [Math.cos(turn) / 2, Math.sin(turn) / 2];
  return (
    <defs>
      <linearGradient id={id} x1={0.5 - x} y1={0.5 - y} x2={0.5 + x} y2={0.5 + y}>
        <stop offset="0" stopColor={along(fill, 0)} /><stop offset="1" stopColor={along(fill, 1)} />
      </linearGradient>
    </defs>
  );
};

const PathView: React.FC<ViewProps<"path">> = ({ el, d }) => {
  const id = useGradientId();
  return <svg viewBox={`0 0 ${el.size} ${el.size}`} width="100%" height="100%" style={{ display: "block", overflow: "visible" }}><SvgFill id={id} fill={d.fill} /><path d={el.d} fill={`url(#${id})`} fillRule="evenodd" /></svg>;
};

const isPicture = (path: string) => /\.(png|jpe?g|webp)$/i.test(path);
/** A piece of the real product or the logo, filling the element. */
const ImageView: React.FC<ViewProps<"image"> & { urls: FootageUrls }> = ({ el, d, urls }) => {
  const { fps } = useVideoConfig();
  const { box: [x, y, w, h], width, height, at, path } = el.cut;
  const k = Math.max(d.w / w, d.h / h);
  const size = { width, height, maxWidth: "none" } as const;
  return (
    <div style={{ position: "relative", overflow: "hidden", width: "100%", height: "100%", borderRadius: Math.min(d.radius, d.w / 2, d.h / 2) }}>
      <div style={{ position: "absolute", left: (d.w - w * k) / 2, top: (d.h - h * k) / 2, width, height, transformOrigin: "0 0", transform: `scale(${k}) translate(${-x}px, ${-y}px)` }}>
        {isPicture(path) ? <Img src={urlOf(urls, { path })} style={size} /> : <Freeze frame={0}><OffthreadVideo src={urlOf(urls, { path })} muted trimBefore={Math.round(at * fps)} style={size} /></Freeze>}
      </div>
    </div>
  );
};

function urlOf(urls: FootageUrls, { path }: Pick<AdCut, "path">): string {
  const url = urls[path];
  // Drawing the ad without it would only show later, in the finished video.
  if (!url) throw new Error(`the ad shows the clip ${path}, but it was not passed to the renderer`);
  return url;
}

const LONG_WAVE = 60;
/** Bars that move like a voice: louder in the middle, and pushed by the beat. */
const WaveView: React.FC<ViewProps<"wave"> & { t: number; beatS: number }> = ({ el, d, t, beatS, still }) => {
  const kick = Math.exp(-5 * ((t / beatS) % 1));
  const width = d.w / (el.bars * 1.75);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      {Array.from({ length: el.bars }, (_, i) => {
        const u = el.bars === 1 ? 0.5 : i / (el.bars - 1);
        // A long one runs across the stage, louder and softer as someone talks.
        const swell = el.bars > LONG_WAVE ? 0.62 + 0.38 * Math.sin(i * 0.31) * Math.sin(i * 0.087 + 1) : 0.35 + 0.65 * Math.sin(Math.PI * u);
        const talk = 0.5 + 0.28 * Math.sin(t * 7.3 + i * 0.9) + 0.22 * Math.sin(t * 11.9 - i * 1.7);
        const grow = still ? 1 : spring(d.since - Math.abs(u - 0.5) * 0.35, SPRINGS.snappy);
        const height = Math.max(width, d.h * swell * clamp(talk * (0.72 + 0.4 * kick), 0.08, 1) * grow);
        return <div key={i} style={{ width, height, borderRadius: width, background: along(d.fill, u) }} />;
      })}
    </div>
  );
};

const ProgressView: React.FC<ViewProps<"progress">> = ({ el, d }) => (
  <div style={{ width: "100%", height: "100%", borderRadius: d.h, background: el.track, overflow: "hidden" }}>
    <div style={{ width: `${Math.max((d.h / d.w) * 100, d.value * 100)}%`, height: "100%", borderRadius: d.h, background: css(d.fill) }} />
  </div>
);

const RingView: React.FC<ViewProps<"ring">> = ({ el, d, still }) => {
  const id = useGradientId();
  const k = d.w / el.w;
  const stroke = el.width * k;
  const r = (d.w - stroke) / 2;
  const value = d.value * (still ? 1 : easeOut(d.since, 0, 0.9));
  const common = { cx: d.w / 2, cy: d.w / 2, r, fill: "none", strokeWidth: stroke } as const;
  return (
    <svg viewBox={`0 0 ${d.w} ${d.w}`} width="100%" height="100%" style={{ display: "block", transform: "rotate(-90deg)" }}>
      <SvgFill id={id} fill={d.fill} />
      <circle {...common} stroke={el.track} />
      {value > 0.004 ? <circle {...common} stroke={`url(#${id})`} strokeLinecap="round" pathLength={1} strokeDasharray={`${value} 1`} /> : null}
    </svg>
  );
};

const BarsView: React.FC<ViewProps<"bars"> & { look: AdLook }> = ({ el, d, still, look }) => {
  const gap = d.w * 0.32 / el.values.length;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-end", gap }}>
      {el.values.map((v, i) => (
        <div key={i} style={{ flex: 1, height: `${Math.max(3, v * 100 * (still ? 1 : spring(d.since - i * 0.045, SPRINGS[look.feel])))}%`, borderRadius: d.w * 0.02, background: along(d.fill, i / (el.values.length - 1)) }} />
      ))}
    </div>
  );
};

export type ElementProps = { d: Drawn; look: AdLook; urls: FootageUrls; t: number; beatS: number };
/** The first picture is the cover of the video: what it shows is already there. */
const inFirstPicture = (d: Drawn, t: number) => d.since >= t + 0.5;

export const ElementView: React.FC<ElementProps> = ({ d, look, urls, t, beatS }) => {
  const still = inFirstPicture(d, t);
  const { el } = d;
  switch (el.kind) {
    case "box": return <BoxView el={el} d={d} still={still} />;
    case "text": return <TextElementView el={el} d={d} look={look} still={still} />;
    case "icon": return <IconView el={el} d={d} still={still} />;
    case "path": return <PathView el={el} d={d} still={still} />;
    case "image": return <ImageView el={el} d={d} still={still} urls={urls} />;
    case "wave": return <WaveView el={el} d={d} still={still} t={t} beatS={beatS} />;
    case "progress": return <ProgressView el={el} d={d} still={still} />;
    case "ring": return <RingView el={el} d={d} still={still} />;
    // The studio draws all of these at once, on one picture.
    case "solid": return null;
    case "bars": return <BarsView el={el} d={d} still={still} look={look} />;
  }
};
