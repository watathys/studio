import { ABBREVIATIONS, PRONUNCIATIONS } from "./pronunciations";
import { decimalToWords, numberToWords, ordinalToWords, yearToWords } from "./numbers";

const LEAD = /^["'\u201c\u2018(\[]+/;
const TRAIL = /[.,!?;:"'\u201d\u2019)\]\u2014\u2026]+$/;
const YEAR_PREPS = new Set(["in", "since", "by", "from", "until", "till", "before", "after", "during", "of", "circa", "year", "around"]);
const MAGNITUDES = new Set(["hundred", "thousand", "million", "billion", "trillion"]);
const CURRENCY: Record<string, [one: string, many: string]> = {
  $: ["dollar", "dollars"],
  "\u00a5": ["yen", "yen"],
  "\u20ac": ["euro", "euros"],
  "\u00a3": ["pound", "pounds"],
};
const SUFFIX: Record<string, string> = { k: "thousand", m: "million", mn: "million", b: "billion", bn: "billion" };

export type NormalizeOptions = {
  pronunciations?: Readonly<Record<string, string>>;
  /** Called for every token that changed, with the plain and spoken forms. */
  onChange?: (plain: string, spoken: string) => void;
};

/** Splits plain text into words. A lone punctuation token (like "...") joins the word before it. */
export function splitWords(text: string): string[] {
  const out: string[] = [];
  for (const token of text.trim().split(/\s+/).filter(Boolean)) {
    if (out.length && !/[\p{L}\p{N}]/u.test(token)) out[out.length - 1] += token;
    else out.push(token);
  }
  return out;
}

const pluralize = (w: string) => (w.endsWith("y") ? `${w.slice(0, -1)}ies` : `${w}s`);
const core = (token: string) => token.replace(LEAD, "").replace(TRAIL, "").toLowerCase();

function convertCore(
  c: string,
  prevCore: string,
  nextCore: string,
  pronunciations: Readonly<Record<string, string>>,
  pending: { currency?: string },
): string[] | null {
  const cur = c.match(/^([$\u00a5\u20ac\u00a3])(\d[\d,]*(?:\.\d+)?)(k|mn|m|bn|b)?$/i);
  if (cur) {
    const [one, many] = CURRENCY[cur[1]!]!;
    const amount = cur[2]!.replace(/,/g, "");
    const suffix = cur[3] ? SUFFIX[cur[3].toLowerCase()] : undefined;
    const cents = !suffix && /^\d+\.\d{2}$/.test(amount);
    if (cents) {
      const [d, cc] = amount.split(".") as [string, string];
      const dollars = Number(d);
      const centsWords = `${numberToWords(Number(cc))} ${Number(cc) === 1 ? "cent" : "cents"}`;
      if (dollars === 0) return centsWords.split(" ");
      if (Number(cc) === 0) return `${numberToWords(dollars)} ${dollars === 1 ? one : many}`.split(" ");
      return `${numberToWords(dollars)} ${dollars === 1 ? one : many} and ${centsWords}`.split(" ");
    }
    const words = decimalToWords(amount);
    if (suffix) return `${words} ${suffix} ${many}`.split(" ");
    if (MAGNITUDES.has(nextCore)) {
      pending.currency = many;
      return words.split(" ");
    }
    return `${words} ${amount === "1" ? one : many}`.split(" ");
  }

  const pct = c.match(/^(\d[\d,]*(?:\.\d+)?)%$/);
  if (pct) return `${decimalToWords(pct[1]!)} percent`.split(" ");

  const ord = c.match(/^(\d+)(st|nd|rd|th)$/i);
  if (ord) return ordinalToWords(Number(ord[1])).split(" ");

  const decade = c.match(/^(\d{4})s$/);
  if (decade) {
    const words = yearToWords(Number(decade[1])).split(" ");
    words[words.length - 1] = pluralize(words[words.length - 1]!);
    return words;
  }

  if (/^\d[\d,]*(?:\.\d+)?$/.test(c)) {
    const plain = c.replace(/,/g, "");
    const n = Number(plain);
    const isYear = /^\d{4}$/.test(c) && n >= 1100 && n <= 2099 && YEAR_PREPS.has(prevCore);
    return (isYear ? yearToWords(n) : decimalToWords(plain)).split(" ");
  }

  const poss = c.match(/^(.*?)(['\u2019]s)?$/)!;
  const respelled = pronunciations[poss[1]!.toLowerCase()];
  if (respelled) {
    const spelled = /^\p{Lu}/u.test(c) ? respelled.replace(/\p{L}/u, (ch) => ch.toUpperCase()) : respelled;
    return [spelled + (poss[2] ?? "")];
  }

  if (/\d/.test(c)) {
    return c
      .replace(/\d+/g, (d, offset: number) => {
        const words = numberToWords(Number(d));
        return /[a-z]/i.test(c[offset + d.length] ?? "") ? `${words} ` : words;
      })
      .split(" ");
  }
  return null;
}

/**
 * Turns plain words into what is said aloud: numbers, years, money, percents,
 * ordinals and abbreviations in words, hard names respelled. Each plain word
 * becomes one or more spoken words, so word timings can be mapped back.
 */
export function normalizeWords(words: readonly string[], opts: NormalizeOptions = {}): string[][] {
  const pronunciations = { ...PRONUNCIATIONS, ...opts.pronunciations };
  const pending: { currency?: string } = {};

  return words.map((word, i) => {
    const wasPending = pending.currency;
    pending.currency = undefined;

    const abbr = ABBREVIATIONS[word.toLowerCase()];
    if (abbr) {
      opts.onChange?.(word, abbr);
      return [abbr];
    }

    const lead = word.match(LEAD)?.[0] ?? "";
    const rest = word.slice(lead.length);
    const trail = rest.match(TRAIL)?.[0] ?? "";
    const c = rest.slice(0, rest.length - trail.length);

    // "$8.5 billion": the currency name goes after the magnitude word.
    const spoken =
      wasPending && MAGNITUDES.has(c.toLowerCase())
        ? [c, wasPending]
        : convertCore(c, core(words[i - 1] ?? ""), core(words[i + 1] ?? ""), pronunciations, pending);
    if (!spoken) return [word];

    spoken[0] = lead + spoken[0];
    spoken[spoken.length - 1] += trail;
    opts.onChange?.(word, spoken.join(" "));
    return spoken;
  });
}
