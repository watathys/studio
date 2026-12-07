/**
 * Hook formula bank, stored as data. Cached in the model prompt.
 *
 * Source: the five hook types in the master-animator skill ("Market Lore
 * format": brand question, bold claim, "you've been ... wrong", number/stat,
 * visual-first) plus the formula names used in the creator's shipped scripts
 * (Surprising Fact, Would You?, Brand Question, The Statistic).
 *
 * `name` is the key stored in `hooks.formula`.
 */
export type HookFormula = {
  name: string;
  /** What the hook does, in one line. */
  idea: string;
  /** Shape of the line. */
  pattern: string;
  example: string;
  /** Default lead formulas, used when the user has no Hook Playbook yet. */
  lead?: boolean;
  /** Only allowed when `condition` holds. Never used as an automatic lead. */
  condition?: string;
};

export const HOOK_FORMULAS: readonly HookFormula[] = [
  {
    name: "Surprising Fact",
    idea: "A true, specific, counterintuitive fact stated flat, with no question.",
    pattern: "[Known thing] [does/is/exists] [unexpected thing].",
    example: "Japan's FamilyMart sells a chicken that exists because customers complained about bones.",
    lead: true,
  },
  {
    name: "Would You?",
    idea: "Puts the viewer in the story with a yes/no choice that makes them want the answer.",
    pattern: "Would you [do specific thing] just to [get specific payoff]?",
    example: "Would you go to Japan just to try their legendary Famichiki?",
    lead: true,
  },
  {
    name: "Brand Question",
    idea: "A question about a brand everyone knows, naming it in the first sentence. Add a Japan angle only when the story really has one.",
    pattern: "Is [brand] [A or B]? / How did [brand] [win/become] [thing]?",
    example: "Is 7-Eleven an American or Japanese company?",
  },
  {
    name: "The Statistic",
    idea: "One striking number tied to something familiar.",
    pattern: "[Brand/thing] has [number + unit] of [one odd thing].",
    example: "FamilyMart has sold 2.6 billion of one piece of chicken.",
  },
  {
    name: "Bold Claim",
    idea: "A confident claim the viewer wants to see defended.",
    pattern: "[Thing] is [superlative or reversal] because [teased reason].",
    example: "The world's best restaurant guide was invented to sell more tires.",
  },
  {
    name: "You've Been Wrong",
    idea: "Corrects something the viewer thinks they know about a familiar thing.",
    pattern: "You've been [doing/saying/assuming] [familiar thing] wrong.",
    example: "You've been thinking KitKat is a British brand. It isn't.",
  },
  {
    name: "Visual First",
    idea: "A very short line that lets the picture carry the hook. Five words or fewer.",
    pattern: "[Short label for the strange image].",
    example: "A tire company's restaurant list.",
  },
  {
    name: "Contrast",
    idea: "Sets two things the viewer assumes are unrelated or opposed against each other.",
    pattern: "[Small/unlikely party] beat [big/obvious party] at [its own game].",
    example: "Convenience stores beat KFC at its own game.",
  },
  {
    name: "Nobody Tells You",
    idea: "Promises the hidden reason behind an everyday thing.",
    pattern: "Nobody tells you why [everyday thing] [odd detail].",
    example: "Nobody tells you why every Lawson receipt looks the same.",
  },
  {
    name: "Why Is X?",
    idea: "A plain why-question. Weak on its own, so only use it when the question itself contains the surprise.",
    pattern: "Why is [A] [doing the thing you would never expect from A]?",
    example: "Why is a tire company judging restaurants?",
    condition: "the question itself contains the surprise (the oddity is in the question, not only in the answer)",
  },
] as const;

export const FORMULA_NAMES: readonly string[] = HOOK_FORMULAS.map((f) => f.name);

export const getFormula = (name: string): HookFormula | undefined => HOOK_FORMULAS.find((f) => f.name === name);

/**
 * The 5-point hook rubric. One point per criterion. The model answers each
 * yes/no and the score is computed in code (never the model's own total).
 */
export const HOOK_RUBRIC = [
  {
    key: "stops_scroll",
    rule: "The first three words create curiosity or tension. No throat-clearing (\"So\", \"Today\", \"In this video\").",
  },
  { key: "specific", rule: "It names a real brand, number or thing. Nothing vague like \"this company\"." },
  { key: "surprise", rule: "It holds a fact or twist the viewer could not have predicted." },
  { key: "keeps_promise", rule: "The body pays off exactly what the hook promises. No clickbait, no invented link." },
  {
    key: "loops",
    rule: "The script's last line runs straight into it as the next sentence, and it is easy to say aloud in about 3 seconds.",
  },
] as const;

export type RubricKey = (typeof HOOK_RUBRIC)[number]["key"];
