import { countWords, HOOK_MAX_ON_SCREEN_WORDS, TEAM_HOOK_MAX_SPOKEN_WORDS } from "@lore/shared";

/** Something a viewer hears or reads, and what to call it when it is wrong. */
export type Said = { label: string; text: string };
export type HookText = { spoken: string; on_screen: string };

/** Words that take a story back while telling it. */
const HEDGE = /\b(the story goes|(the )?popular version|how (people|they) tell|legend (has it|says|goes)|according to legend|as (people|they) tell it|they say(?=[,.])|it is said|(is|was) said to|rumou?r has it|supposedly|reportedly|allegedly)\b/i;

export const hedgeProblems = ({ label, text }: Said): string[] => {
  const hedge = HEDGE.exec(text)?.[0];
  return hedge ? [`${label}: cut "${hedge}" and tell it straight.`] : [];
};

const FIRST_PERSON = /\b(I|me|my|mine)\b/i;
const QUOTED = /["“][^"”]*["”]/g;

/** Without a founder's note there is nobody to say "I": it would be a customer we made up. Words between quotation marks are fine. */
export const madeUpPerson = ({ label, text }: Said, founderNote?: string): string[] =>
  founderNote || !FIRST_PERSON.test(text.replace(QUOTED, "")) ? [] : [`${label}: nobody real is speaking here, so there is no "I". Say it to "you", or tell it about somebody.`];

export function hookProblems({ spoken, on_screen }: HookText, label: string): string[] {
  const [heard, shown] = [countWords(spoken), countWords(on_screen)];
  if (heard === 0) return [`${label}: it is empty.`];
  return [
    ...(heard > TEAM_HOOK_MAX_SPOKEN_WORDS ? [`${label}: ${heard} spoken words, max ${TEAM_HOOK_MAX_SPOKEN_WORDS}.`] : []),
    ...(shown > HOOK_MAX_ON_SCREEN_WORDS ? [`${label}: ${shown} words on screen, max ${HOOK_MAX_ON_SCREEN_WORDS}.`] : []),
    ...hedgeProblems({ label, text: `${spoken} ${on_screen}` }),
  ];
}
