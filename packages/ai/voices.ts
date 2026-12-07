/**
 * Curated ElevenLabs voices. `id` is the ElevenLabs voice id.
 *
 * `best_for` is a flat list of tags that recommendVoice matches against the
 * project: formats (story, explainer, howto, brand), tones (warm, curious,
 * authoritative, deadpan, playful, energetic, dramatic, calm) and style
 * keywords (lantern, noir, neon, claymation, storybook, existential).
 *
 * Odom and Michael Dan are the creator's own house voices. The other six are
 * ElevenLabs library voices. Run `verifyVoices()` after changing this list.
 */
export type Voice = {
  id: string;
  name: string;
  vibe: string;
  best_for: readonly string[];
};

export const VOICES: readonly Voice[] = [
  {
    id: "O25OBJSCm417f6WHn13t",
    name: "Odom",
    vibe: "Steady, curious storyteller. The Market Lore voice.",
    best_for: ["story", "brand", "explainer", "warm", "curious", "lantern", "storybook"],
  },
  {
    id: "QngvLQR8bsLR5bzoa6Vv",
    name: "Michael Dan",
    vibe: "Dry, deadpan, friendly instructor. The How to Human voice.",
    best_for: ["howto", "deadpan", "playful", "existential"],
  },
  {
    id: "nPczCjzI2devNBz1zQrb",
    name: "Brian",
    vibe: "Deep, resonant, warm narrator with weight.",
    best_for: ["story", "brand", "dramatic", "warm", "noir", "storybook"],
  },
  {
    id: "onwK4e9ZLuTAKqWW03F9",
    name: "Daniel",
    vibe: "Authoritative British broadcaster. Calm and clear.",
    best_for: ["explainer", "brand", "authoritative", "calm", "noir"],
  },
  {
    id: "IKne3meq5aSn9XLyUdCD",
    name: "Charlie",
    vibe: "Casual, upbeat Australian. Easygoing and funny.",
    best_for: ["howto", "playful", "energetic", "neon", "claymation"],
  },
  {
    id: "TX3LPaxmHKxFdv7VOQHJ",
    name: "Liam",
    vibe: "Young, articulate and quick. Good for fast facts.",
    best_for: ["explainer", "brand", "energetic", "curious", "neon"],
  },
  {
    id: "EXAVITQu4vr4xnSDxMaL",
    name: "Sarah",
    vibe: "Soft, warm and reassuring. Bedtime-story calm.",
    best_for: ["story", "explainer", "warm", "calm", "storybook", "claymation"],
  },
  {
    id: "cgSgspJ2msm6clMCkdW9",
    name: "Jessica",
    vibe: "Bright, playful and expressive.",
    best_for: ["howto", "brand", "playful", "energetic", "claymation"],
  },
] as const;

export const getVoice = (id: string): Voice | undefined => VOICES.find((v) => v.id === id);
