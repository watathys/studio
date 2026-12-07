// Word-pop captions in the voice's exact words: short function words ride with the next word, a cue stays up while
// it is being said and swaps on the next word (no fades). Same timing as Lantern Pro; plain system font so a render
// never needs the network.
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CAPTION_DEFAULTS } from "@lore/shared";

export type Word = { w: string; s: number; e: number };
export type Cue = { text: string; a: number; b: number };

const GLUE = new Set(["a", "an", "the", "to", "of", "in", "on", "at", "and", "but", "or", "so", "for", "his", "her", "its", "it's", "my", "your", "their", "is", "was", "be", "by", "up", "with", "from", "into", "that"]);
const MAX_CHARS = 14;
const MAX_WORDS = 3;
const TAIL_S = 0.35;

/** Groups words into cues. Cue times are frames of the rendered video. */
export function makeCues(words: Word[], fps: number): Cue[] {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const len = cur.map((x) => x.w).join(" ").length;
    const glue = GLUE.has(w.w.toLowerCase().replace(/[^a-z']/g, "")) && !/[.,!?;:]$/.test(w.w);
    const canJoin = next && glue && cur.length < MAX_WORDS && len + 1 + next.w.length <= MAX_CHARS && next.s - w.e < 0.25;
    if (!canJoin) {
      groups.push(cur);
      cur = [];
    }
  });
  if (cur.length) groups.push(cur);
  return groups.map((g, i) => {
    const a = Math.max(0, Math.round(g[0]!.s * fps) - 1);
    const nextA = groups[i + 1] ? Math.max(0, Math.round(groups[i + 1]![0]!.s * fps) - 1) : Infinity;
    const hold = Math.round((g[g.length - 1]!.e + TAIL_S) * fps);
    return { text: g.map((w) => w.w).join(" "), a, b: Math.max(a + 1, Math.min(nextA, hold)) };
  });
}

const FONT = `"Arial Black", "Helvetica Neue", Arial, sans-serif`;

export const Captions: React.FC<{ words: Word[]; style?: { size?: number | undefined; y?: number | undefined } | undefined }> = ({ words, style }) => {
  const f = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const cues = useMemo(() => makeCues(words, fps), [words, fps]);
  const cue = cues.find((q) => f >= q.a && f < q.b);
  if (!cue) return null;
  const size = (style?.size ?? CAPTION_DEFAULTS.size) * height;
  const y = (style?.y ?? CAPTION_DEFAULTS.y) * height;
  const n = f - cue.a;
  const pop = n === 0 ? 0.86 : n === 1 ? 1.06 : n === 2 ? 1.02 : 1;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", left: "6%", right: "6%", top: y - size * 0.6, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1.2,
          color: "#fff", WebkitTextStroke: `${Math.round(size * 0.1)}px #000`, paintOrder: "stroke fill", textShadow: "0 4px 10px rgba(0,0,0,.45)", transform: `scale(${pop})`,
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};
