import { MIN_PAYOUT_CENTS, formatUsd } from "@lore/shared";

export type TermsSection = { title: string; body: string };

/** "30%" for 0.3, "12.5%" for 0.125. */
export const percent = (share: number) => `${Number((share * 100).toFixed(2))}%`;

/**
 * The partner terms shown on /creators/terms. The wording is a plain-language draft: have a lawyer read it
 * before real creators sign. Change it only together with PARTNER_TERMS_VERSION in packages/shared, so everyone
 * accepts the new text again. The share shown here is the one stored with their acceptance.
 */
export function partnerTerms(share: number): TermsSection[] {
  return [
    {
      title: "What you give Lore Studio",
      body:
        "A licence to run your style pack inside Lore Studio: to build it, render videos with it for our users, " +
        "show previews of it, and keep rendered videos available to the people who made them. You keep ownership of " +
        "the style. The licence is non-exclusive, and you can stop offering a style at any time; videos already " +
        "made in it stay usable by their owners.",
    },
    {
      title: "What you promise",
      body:
        "You made the style, or you have the right to license everything in it: art, characters, fonts, sounds " +
        "and code. It contains no real brand logos or other people's trademarks and characters, and nothing " +
        "unlawful or hateful. Our automatic checks are a safety net and do not replace this promise.",
    },
    {
      title: "Your share",
      body:
        `You earn ${percent(share)} of what users pay for credits spent on videos made in your style, after ` +
        "refunds. Credits spent on your own projects do not count. Earnings add up all month and are paid once a " +
        `month by bank transfer through Stripe Connect. Anything under ${formatUsd(MIN_PAYOUT_CENTS)} carries over ` +
        "to the next month. You pay your own taxes on what you earn.",
    },
    {
      title: "Review and removal",
      body:
        "We review every version before it goes live and can ask for changes, refuse a pack, or take a style " +
        "down, for example after a rights complaint. Views you claim about your own videos are shown on your " +
        "style page only after we have checked your proof.",
    },
    {
      title: "Changes",
      body:
        "If we change these terms you will be asked to accept the new version before your next upload. A new " +
        "revenue share only applies to styles you submit after you accept it.",
    },
  ];
}
