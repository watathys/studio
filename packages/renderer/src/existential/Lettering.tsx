// Existential's words, ported from Thys's template (Titles.tsx, Captions.tsx): titles whose letters slam in one by one,
// glowing signs, and karaoke captions with the spoken word in gold.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ROUND } from "../flat/fonts";
import { fitText } from "../flat/text";
import type { Board } from "../flat/sets";
import { C, CAPTION, glow, TITLE } from "./theme";

export interface Word { w: string; s: number; e: number }
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);

/** The width of a line of Fredoka capitals at 1 px, near enough to fit it without measuring. */
export const capsWidth = (s: string): number => [...s].reduce((n, ch) => n + (ch === " " ? 0.28 : /[MW]/.test(ch) ? 0.88 : /[I1.,'!:]/.test(ch) ? 0.36 : 0.67), 0);

export function SlamTitle({ text, since }: { text: string; since: number }) {
  const { size, lines } = fitText(text.toUpperCase(), 960, TITLE.size * 2.3, capsWidth, 1.12, TITLE.size);
  const before = lines.map((_, i) => lines.slice(0, i).join("").length);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {lines.map((line, n) => (
        <div key={n} style={{ position: "absolute", left: 0, right: 0, top: TITLE.y + n * size * 1.12 - size * 0.55, display: "flex", justifyContent: "center", fontFamily: ROUND, fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: "0.02em", color: C.gold, textShadow: glow(C.gold), whiteSpace: "pre" }}>
          {[...line].map((ch, i) => {
            const t = since - (before[n]! + i) * TITLE.stagger;
            const s = TITLE.slam;
            const at = (v: readonly number[]) => interpolate(t, [...s.f], [...v], { ...clamp, easing: ease });
            return <span key={i} style={{ display: "inline-block", opacity: t < 0 ? 0 : at(s.opacity), transform: `scale(${at(s.scale)})`, transformOrigin: "50% 60%", filter: `blur(${Math.max(0.6, at(s.blur))}px)` }}>{ch}</span>;
          })}
        </div>
      ))}
    </AbsoluteFill>
  );
}

/** A tube catching: on, nearly off, on. */
const flicker = (f: number): number => interpolate(f, [0, 2, 4, 6], [0, 1, 0.25, 1], clamp);

/** Glowing words in the place itself, letter after letter; part of the SVG stage. */
export function GlowSign({ words, board: b, since, color, framed }: { words: string; board: Board; since: number; color: string; framed: boolean }) {
  const { size, lines } = fitText(words.toUpperCase(), b.w * (framed ? 0.84 : 1), b.h * (framed ? 0.76 : 1), capsWidth, 1.14, 150);
  const before = lines.map((_, i) => lines.slice(0, i).join("").length);
  return (
    <g style={{ textShadow: glow(color) }} fontFamily={ROUND} fontWeight={600} fontSize={size} fill={color} textAnchor="middle" dominantBaseline="central">
      {lines.map((line, n) => (
        <text key={n} x={b.x + b.w / 2} y={b.y + b.h / 2 + (n - (lines.length - 1) / 2) * size * 1.14}>
          {[...line].map((ch, i) => <tspan key={i} opacity={flicker(since - (before[n]! + i) * 0.7)}>{ch}</tspan>)}
        </text>
      ))}
    </g>
  );
}

export function phrases(words: readonly Word[]): Word[][] {
  const out: Word[][] = [];
  for (const w of words) {
    const cur = out[out.length - 1];
    const length = cur ? [...cur, w].map((x) => x.w).join(" ").length : 0;
    if (!cur || cur.length >= CAPTION.maxWords || length > CAPTION.maxChars || /[.!?]$/.test(cur[cur.length - 1]!.w)) out.push([w]);
    else cur.push(w);
  }
  return out;
}

export function Karaoke({ words, style }: { words: readonly Word[]; style?: { size?: number | undefined; y?: number | undefined } | undefined }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const all = useMemo(() => phrases(words), [words]);
  const t = (frame + 1) / fps;
  const n = all.reduce((k, p, i) => (p[0]!.s <= t ? i : k), -1);
  const phrase = all[n];
  if (!phrase) return null;
  const last = phrase[phrase.length - 1]!;
  if (t > last.e + 0.6) return null;
  const active = phrase.reduce((k, w, i) => (w.s <= t ? i : k), 0);
  const fs = (style?.size ?? CAPTION.size) * height;
  const px = Math.min(fs, (width * 0.9) / (capsWidth(phrase.map((w) => w.w.toUpperCase()).join(" ")) + 0.4));
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: (style?.y ?? CAPTION.y) * height - px * 0.6, display: "flex", justifyContent: "center", alignItems: "baseline", gap: px * 0.32, whiteSpace: "nowrap", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.55))" }}>
        {phrase.map((w, i) => (
          <span key={i} style={{ fontFamily: ROUND, fontWeight: 600, fontSize: px, lineHeight: 1, textTransform: "uppercase", display: "inline-block", color: i === active ? C.capGold : C.capWhite, WebkitTextStroke: `${CAPTION.outline * 2}px ${C.capOutline}`, paintOrder: "stroke fill", strokeLinejoin: "round", transform: `scale(${i === active ? CAPTION.active : 1})`, transformOrigin: "50% 75%" }}>{w.w}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
}
