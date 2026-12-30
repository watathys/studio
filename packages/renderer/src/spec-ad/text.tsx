// The words of a spec ad. Letters come down into place in one wave, small and tilted first, straight when they land.
import React from "react";
import type { AdElement, AdLook } from "@lore/shared";
import { FACES, faceOf } from "./fonts";
import { along, clamp, easeOut, spring, SPRINGS, type Gradient } from "./motion";
import type { Drawn } from "./stage";
import { typingSeconds } from "./typing";

type TextElement = Extract<AdElement, { kind: "text" }>;
const LINE_HEIGHT = 1.1;
/** One letter after another, and never so slow that a long line is still coming in when it should be read. */
const LETTER_S = 0.03;
const WORD_S = 0.09;
const ALL_IN_S = 0.5;
/** Where a letter starts, in its own size: up, to the left, tilted and small. */
const LETTER_FROM = { up: 0.72, left: 0.34, turn: -16, size: 0.45 };
const CARET_S = 0.53;
/** How long the caret stays after the last letter: the next line may have one of its own by then. */
const CARET_STAYS_S = 0.5;
const COUNT_S = 0.9;

/** Letters and words leave the way they came. The rest fades. */
export const goesByWord = (el: AdElement): boolean => el.kind === "text" && (el.move ?? "letters") !== "fade" && el.move !== "type" && el.move !== "count";
const WORD_GOES_S = 0.16;
const ALL_GONE_S = 0.08;

type Unit = { text: string; at: number; /** Where in the text, 0 to 1. */ along: number };

/** Words, each with its letters: a line only ever breaks between words. */
function unitsOf(text: string, move: "letters" | "words"): Unit[][][] {
  const lines = text.split("\n").map((l) => l.split(" "));
  const count = move === "letters" ? text.length : lines.flat().length;
  const step = Math.min(move === "letters" ? LETTER_S : WORD_S, ALL_IN_S / count);
  let n = 0;
  return lines.map((words) => words.map((word) => {
    const units = move === "words" ? [word] : [...word];
    return units.map((u) => { const i = n++; return { text: u, at: i * step, along: count > 1 ? i / (count - 1) : 0 }; });
  }));
}

/** The first word goes first, up and out of focus, and the others follow. */
function goingWord(leaving: number, along: number, size: number): React.CSSProperties {
  if (leaving <= 0) return {};
  const p = clamp((leaving - along * ALL_GONE_S) / WORD_GOES_S);
  return { transform: `translateY(${-p * p * size * 0.7}px)`, opacity: 1 - p, filter: `blur(${p * size * 0.1}px)` };
}

const fromAbove = (left: number, size: number): string => `translate(${-left * size * LETTER_FROM.left}px, ${-left * size * LETTER_FROM.up}px) rotate(${left * LETTER_FROM.turn}deg) scale(${1 - left * (1 - LETTER_FROM.size)})`;

const Rising: React.FC<{ el: TextElement; d: Drawn; look: AdLook; still: boolean; fill: Gradient }> = ({ el, d, look, still, fill }) => {
  const byWord = el.move === "words";
  const count = el.text.split(/\s+/).length;
  let word = 0;
  return (
    <>
      {unitsOf(el.text, byWord ? "words" : "letters").map((words, l) => (
        <div key={l}>
          {words.map((units, w) => (
            <React.Fragment key={w}>
              {w > 0 ? " " : null}
              <span style={{ display: "inline-block", whiteSpace: "nowrap", ...goingWord(d.leaving, count > 1 ? word++ / (count - 1) : 0, el.size) }}>
                {units.map((u, i) => {
                  const since = still ? 9 : d.since - u.at;
                  const p = spring(since, SPRINGS[look.feel]);
                  const seen = still ? 1 : easeOut(since, 0, 0.2);
                  const blur = (1 - seen) * el.size * 0.12;
                  return (
                    <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: along(fill, u.along), opacity: seen, transform: byWord ? `translateY(${(1 - p) * el.size * 0.42}px)` : fromAbove(1 - p, el.size), ...(blur > 0.4 ? { filter: `blur(${blur}px)` } : {}) }}>{u.text}</span>
                  );
                })}
              </span>
            </React.Fragment>
          ))}
        </div>
      ))}
    </>
  );
};

const Typed: React.FC<{ el: TextElement; d: Drawn; still: boolean; fill: Gradient }> = ({ el, d, still, fill }) => {
  const whole = typingSeconds(el.text, d.stays);
  const shown = still ? el.text.length : Math.floor(clamp(d.since / whole) * el.text.length);
  const typing = d.since < whole;
  const caret = !still && (typing || (d.since < whole + CARET_STAYS_S && (d.since - whole) % (2 * CARET_S) < CARET_S));
  const color = along(fill, 0);
  return (
    <span style={{ color, whiteSpace: "pre-wrap" }}>
      {el.text.slice(0, shown)}
      <span style={{ display: "inline-block", width: 0, height: "0.95em", verticalAlign: "-0.14em" }}>
        <span style={{ display: "block", width: Math.max(4, el.size * 0.07), height: "100%", marginLeft: el.size * 0.06, borderRadius: 9, background: color, opacity: caret ? 1 : 0 }} />
      </span>
      {/* Keeps its room, so that nothing jumps while it is typed. */}
      <span style={{ opacity: 0 }}>{el.text.slice(shown)}</span>
    </span>
  );
};

/** Runs every number in the text up from zero, written the way it was written. */
export function counted(text: string, p: number): string {
  return text.replace(/\d[\d,]*(\.\d+)?/g, (written) => {
    const decimals = written.split(".")[1]?.length ?? 0;
    const now = Number(written.replace(/,/g, "")) * p;
    return written.includes(",") || decimals ? now.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: written.includes(",") }) : String(Math.round(now));
  });
}

export const TextElementView: React.FC<{ el: TextElement; d: Drawn; look: AdLook; /** Already there in the first picture. */ still: boolean }> = ({ el, d, look, still }) => {
  const face = FACES[faceOf(el, look)];
  const move = el.move ?? "letters";
  // Laid out at its own size and then scaled, so that a line does not wrap another way while it grows. It grows from the
  // side it is lined up on, so that it stays in line with what is above and below it.
  const k = d.size / el.size;
  const align = el.align ?? "center";
  const side = { left: 0, center: 0.5, right: 1 }[align];
  return (
    <div style={{ width: el.w, height: el.h, marginLeft: (d.w - el.w) * side, marginTop: (d.h - el.h) / 2, transform: `scale(${k})`, transformOrigin: `${side * 100}% 50%`, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: align, fontFamily: `"${face.family}"`, fontWeight: el.weight ?? 640, fontSize: el.size, lineHeight: LINE_HEIGHT, letterSpacing: `${face.tracking}em`, textTransform: el.caps ? "uppercase" : "none", fontVariantNumeric: move === "count" ? "tabular-nums" : "normal", wordSpacing: "0.045em", fontKerning: "normal" }}>
      {move === "type" ? <Typed el={el} d={d} still={still} fill={d.fill} />
        : move === "count" ? <span style={{ color: along(d.fill, 0), opacity: still ? 1 : easeOut(d.since, 0, 0.2) }}>{counted(el.text, still ? 1 : easeOut(d.since, 0, COUNT_S))}</span>
        : move === "fade" ? <span style={{ color: along(d.fill, 0), opacity: still ? 1 : easeOut(d.since, 0, 0.3), whiteSpace: "pre-line" }}>{el.text}</span>
        : <Rising el={el} d={d} look={look} still={still} fill={d.fill} />}
    </div>
  );
};
