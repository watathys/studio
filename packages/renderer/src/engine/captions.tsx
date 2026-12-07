// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/captions.tsx
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "lantern" word-pop captions (lookdev 2026-11), timed from voice/words.json ([{w, s, e}] seconds).
// Measured on the storybook reference: 1 word per caption most of the time, short function words ride with the next
// word ("a giant", "the city"), punctuation kept, sentence case as spoken; white heavy sans with a thin black stroke and a
// soft drop shadow, centred horizontally, text centre at 70.4 % of the frame height, line height ~4.4 % of the frame
// height; a caption is on screen in every frame of speech and swaps on the word (no fades), here with a 3-frame pop.
// Font: Montserrat ExtraBold (SIL OFL, public/fonts/caption-800.woff2) so renders never need the network.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type Word = { w: string; s: number; e: number };
export type Cue = { text: string; a: number; b: number }; // frames [a, b)

export const CAPTION_STYLE = {
  font: "LanternCaption", file: "fonts/caption-800.woff2", weight: 800,
  size: 0.044,        // font size, fraction of frame height
  y: 0.704,           // text centre, fraction of frame height
  stroke: 0.0042,     // black outline width, fraction of frame height
  maxChars: 14, maxWords: 3, lead: 1, tail: 0.35, // join limits; show 1 frame early; hold 0.35 s after the last word
};

const GLUE = new Set(["a", "an", "the", "to", "of", "in", "on", "at", "and", "but", "or", "so", "for", "his", "her", "its", "it's", "my", "your", "their", "is", "was", "be", "by", "up", "with", "from", "into", "that"]);

/** group words into cues: a short function word joins the word after it; punctuation ends a cue */
export function makeCues(words: Word[], fps: number, k = CAPTION_STYLE): Cue[] {
  const cues: Cue[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) { cues.push({ text: cur.map((w) => w.w).join(" "), a: Math.round(cur[0].s * fps) - k.lead, b: 0 }); cur = []; } };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const len = cur.map((x) => x.w).join(" ").length;
    const glue = GLUE.has(w.w.toLowerCase().replace(/[^a-z']/g, "")) && !/[.,!?;:]$/.test(w.w);
    const canJoin = next && glue && cur.length < k.maxWords && len + 1 + next.w.length <= k.maxChars && next.s - w.e < 0.25;
    if (!canJoin) flush();
  });
  flush();
  cues.forEach((c, i) => {
    c.a = Math.max(0, c.a);
    c.b = cues[i + 1]?.a ?? c.a + Math.round(k.tail * fps) + 15; // swap straight to the next cue
  });
  // a long pause: hold at most (word end + tail), then clear
  let wi = 0;
  cues.forEach((c) => {
    const n = c.text.split(" ").length, last = words[wi + n - 1]; wi += n;
    if (last) c.b = Math.min(c.b, Math.round((last.e + k.tail) * fps));
  });
  return cues;
}

const useCaptionFont = (k = CAPTION_STYLE) => {
  const [handle] = useState(() => delayRender("caption font"));
  useEffect(() => {
    const ff = new FontFace(k.font, `url(${staticFile(k.file)}) format("woff2")`, { weight: String(k.weight) });
    ff.load().then((f) => { document.fonts.add(f); continueRender(handle); }).catch(() => continueRender(handle));
  }, [handle, k]);
};

/** The look with a shot list's own size and position laid over it (a global note can set them). */
export const captionLook = (style?: { size?: number | undefined; y?: number | undefined }) => ({
  ...CAPTION_STYLE,
  ...(style?.size !== undefined ? { size: style.size } : {}),
  ...(style?.y !== undefined ? { y: style.y } : {}),
});

export const Captions: React.FC<{ words: Word[]; style?: { size?: number | undefined; y?: number | undefined } | undefined }> = ({ words, style }) => {
  const f = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  useCaptionFont();
  const [cues] = useState(() => makeCues(words, fps));
  const c = cues.find((q) => f >= q.a && f < q.b);
  if (!c) return null;
  const k = captionLook(style), n = f - c.a;
  const pop = n === 0 ? 0.86 : n === 1 ? 1.06 : n === 2 ? 1.02 : 1; // 3-frame pop on each swap
  const px = k.size * height, sw = k.stroke * height;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{
        position: "absolute", left: "6%", right: "6%", top: k.y * height - px * 0.6, textAlign: "center",
        fontFamily: `${k.font}, "Arial Black", sans-serif`, fontWeight: k.weight, fontSize: px, lineHeight: 1.2,
        color: "#ffffff", WebkitTextStroke: `${sw * 2}px #0b0a0c`, paintOrder: "stroke fill",
        textShadow: `0 ${sw * 1.4}px ${sw * 2.2}px rgba(0,0,0,0.45)`,
        transform: `scale(${pop})`, transformOrigin: "50% 50%", letterSpacing: "-0.01em",
      }}>{c.text}</div>
    </AbsoluteFill>
  );
};
