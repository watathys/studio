import type { Project } from "@lore/shared";
import { VOICES, type Voice } from "../../voices";

export type VoiceRecommendation = {
  pick: Voice;
  alternates: Voice[];
};

type Input = {
  format: Project["format"];
  styleSlug: string;
  /** Free tone word (for example "deadpan"). Inferred from the format and idea when missing. */
  tone?: string;
  idea?: string;
};

const FORMAT_TONES: Record<Input["format"], string[]> = {
  story: ["warm", "curious"],
  explainer: ["authoritative", "curious"],
  howto: ["deadpan", "playful"],
  brand: ["warm", "authoritative"],
};

const IDEA_TONES: [RegExp, string][] = [
  [/\b(war|scandal|secret|mystery|banned|collapse|disaster|rivalry)\b/i, "dramatic"],
  [/\b(funny|joke|silly|prank|how to)\b/i, "playful"],
  [/\b(calm|sleep|cozy|gentle|bedtime)\b/i, "calm"],
  [/\b(fast|hack|quick|viral)\b/i, "energetic"],
];

const FORMAT_POINTS = 4;
const TONE_POINTS = 3;
const STYLE_POINTS = 2;

function tonesFor(input: Input): string[] {
  const tones = new Set<string>();
  if (input.tone?.trim()) tones.add(input.tone.trim().toLowerCase());
  for (const [re, tone] of IDEA_TONES) if (input.idea && re.test(input.idea)) tones.add(tone);
  if (tones.size === 0) for (const t of FORMAT_TONES[input.format]) tones.add(t);
  return [...tones];
}

/**
 * Picks the best voice for a project from the curated list, plus 3 alternates.
 * Score: format match, tone matches, style keyword matches. Ties go to list
 * order, so the answer is always the same for the same project.
 */
export function recommendVoice(input: Input, voices: readonly Voice[] = VOICES): VoiceRecommendation {
  const tones = tonesFor(input);
  const styleWords = input.styleSlug.toLowerCase().split("-").filter(Boolean);

  const scored = voices.map((voice, order) => {
    const tags = new Set(voice.best_for);
    const score =
      (tags.has(input.format) ? FORMAT_POINTS : 0) +
      tones.filter((t) => tags.has(t)).length * TONE_POINTS +
      styleWords.filter((w) => tags.has(w)).length * STYLE_POINTS;
    return { voice, score, order };
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);

  const [pick, ...rest] = scored.map((s) => s.voice);
  if (!pick) throw new Error("recommendVoice needs at least one voice");
  return { pick, alternates: rest.slice(0, 3) };
}
