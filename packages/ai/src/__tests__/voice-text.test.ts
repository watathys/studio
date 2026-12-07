import { describe, expect, it } from "vitest";
import { formatForTTS, MAX_ELLIPSES, placeTags, splitLongSentence } from "../voice/format-for-tts";
import { normalizeWords, splitWords } from "../voice/normalize";
import { numberToWords, ordinalToWords, yearToWords } from "../voice/numbers";

const say = (text: string) => normalizeWords(splitWords(text)).map((w) => w.join(" ")).join(" ");

describe("numbers", () => {
  it("reads cardinals the way they are said", () => {
    expect(numberToWords(0)).toBe("zero");
    expect(numberToWords(140)).toBe("one hundred forty");
    expect(numberToWords(33)).toBe("thirty-three");
    expect(numberToWords(6900)).toBe("six thousand nine hundred");
    expect(numberToWords(2_600_000_000)).toBe("two billion six hundred million");
  });
  it("reads years", () => {
    expect(yearToWords(1900)).toBe("nineteen hundred");
    expect(yearToWords(1906)).toBe("nineteen oh six");
    expect(yearToWords(1950)).toBe("nineteen fifty");
    expect(yearToWords(2000)).toBe("two thousand");
    expect(yearToWords(2006)).toBe("two thousand six");
    expect(yearToWords(2026)).toBe("twenty twenty-six");
  });
  it("reads ordinals", () => {
    expect([1, 2, 3, 12, 21, 40, 100].map(ordinalToWords)).toEqual([
      "first", "second", "third", "twelfth", "twenty-first", "fortieth", "one hundredth",
    ]);
  });
});

describe("normalizeWords", () => {
  it("handles money", () => {
    expect(say("It cost $8M.")).toBe("It cost eight million dollars.");
    expect(say("It cost $8.5 billion today")).toBe("It cost eight point five billion dollars today");
    expect(say("Just $1.50!")).toBe("Just one dollar and fifty cents!");
    expect(say("For ¥140 each")).toBe("For one hundred forty yen each");
  });
  it("handles years only after a year word, and decades", () => {
    expect(say("In 1900, they sold tires")).toBe("In nineteen hundred, they sold tires");
    expect(say("In the 1990s it grew")).toBe("In the nineteen nineties it grew");
    expect(say("They sold 1900 tires")).toBe("They sold one thousand nine hundred tires");
  });
  it("handles percents, decimals, ordinals, abbreviations and brand names", () => {
    expect(say("Up 33% in April")).toBe("Up thirty-three percent in April");
    expect(say("2.6 billion sold")).toBe("two point six billion sold");
    expect(say("the 3rd store")).toBe("the third store");
    expect(say("Konbini vs. KFC")).toBe("Kohn-bee-nee versus K-F-C");
    expect(say("Michelin's guide")).toBe("Mish-uh-lin's guide");
    expect(say("7-Eleven opened")).toBe("seven-Eleven opened");
  });
  it("reports what it changed", () => {
    const changes: string[] = [];
    normalizeWords(splitWords("In 2006, Michelin grew"), { onChange: (a, b) => changes.push(`${a}>${b}`) });
    expect(changes).toEqual(["2006,>two thousand six,", "Michelin>Mish-uh-lin"]);
  });
  it("joins a lone punctuation token to the word before it", () => {
    expect(splitWords("restaurants ... judged")).toEqual(["restaurants...", "judged"]);
  });
});

const sentenceOf = (text: string) => normalizeWords(splitWords(text)).map((spoken, i) => ({ word: splitWords(text)[i]!, spoken }));

describe("splitLongSentence", () => {
  it("splits at a comma + conjunction and capitalises", () => {
    const s = sentenceOf("In nineteen hundred the Michelin brothers were selling tires, but business was slow for them.");
    const [a, b] = splitLongSentence(s);
    expect(a!.flatMap((w) => w.spoken).join(" ")).toMatch(/tires\.$/);
    expect(b![0]!.spoken[0]).toBe("But");
  });
  it("leaves short sentences alone", () => {
    expect(splitLongSentence(sentenceOf("No bone, but juicy."))).toHaveLength(1);
  });
});

describe("placeTags", () => {
  const sentences = (n: number) => Array.from({ length: n }, (_, i) => sentenceOf(i === 2 ? "Why now?" : "A plain line."));

  it("tags the first and last sentence, never two in a row, one every 2-3", () => {
    for (let n = 1; n <= 20; n++) {
      const tags = placeTags(sentences(n));
      expect(tags[0], `n=${n} first`).toBeTruthy();
      // With exactly two sentences only the first is tagged (two in a row is worse).
      if (n !== 2) expect(tags[n - 1], `n=${n} last`).toBeTruthy();
      const at = tags.flatMap((t, i) => (t ? [i] : []));
      for (let k = 1; k < at.length; k++) {
        const gap = at[k]! - at[k - 1]!;
        expect(gap, `n=${n} gap`).toBeGreaterThanOrEqual(2);
        expect(gap, `n=${n} gap`).toBeLessThanOrEqual(4);
      }
    }
  });
  it("uses curious for questions and mischievously for the payoff", () => {
    const tags = placeTags(sentences(6));
    expect(tags[2] ?? tags[3]).toBeDefined();
    expect(tags.at(-1)).toBe("mischievously");
  });
});

const SCRIPT = [
  "You see, in 2006, Japan's convenience stores were at war with KFC.",
  "Konbini sold about half of Japan's fried chicken, but every chain sold the same thing: chicken on the bone.",
  "FamilyMart's customers kept saying it was hard to eat.",
  "So FamilyMart made chicken for people on the go.",
  "No bone.",
  "Juicy thigh meat.",
  "140 yen.",
  "Famichiki.",
  "Today, every big konbini sells boneless chicken... and it all started here...",
  "2.6 billion sold... and counting... still...",
  "And KFC? This March, it launched a new snack.",
  "Boneless thigh meat.",
  "Sound familiar?",
].map((line) => ({ line }));

const hooks = [
  { letter: "A", formula: "Would You?", spoken: "Would you go to Japan for Famichiki?", on_screen: "Famichiki", score: 4 },
  { letter: "B", formula: "The Statistic", spoken: "FamilyMart sold 2.6 billion pieces.", on_screen: "2.6 billion", score: 4 },
] as const;

describe("formatForTTS", () => {
  const out = formatForTTS(SCRIPT, [...hooks]);
  const spokenTokens = (text: string) => text.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean);

  it("keeps the plain approved words for captions, in order", () => {
    const plain = SCRIPT.flatMap((l) => splitWords(l.line));
    expect(out.body.words.map((w) => w.word)).toEqual(plain);
  });

  it("maps spoken words to approved words exactly (spokenCount adds up)", () => {
    for (const part of [out.body, ...out.hooks]) {
      expect(spokenTokens(part.text).length, part.part).toBe(part.words.reduce((n, w) => n + w.spokenCount, 0));
    }
  });

  it("puts numbers, years, money in words and respells names", () => {
    expect(out.body.text).toContain("two thousand six");
    expect(out.body.text).toContain("One hundred forty yen");
    expect(out.body.text).toMatch(/two point six billion/i);
    expect(out.body.text).toContain("K-F-C");
    expect(out.body.text).toContain("Fah-mee-chee-kee");
    expect(out.body.text).not.toMatch(/\d/);
  });

  it("splits the long sentence", () => {
    expect(out.body.text).toMatch(/fried chicken\.\s+But every chain/);
  });

  it("allows at most 3 ellipses in the body", () => {
    expect((out.body.text.match(/\.\.\./g) ?? []).length).toBeLessThanOrEqual(MAX_ELLIPSES);
    expect(out.body.text).toContain("\u2014");
  });

  it("tags beats, never two tags in a row, with a tag on the last beat", () => {
    const beats = out.body.text.split("\n\n");
    expect(beats.every((b) => /^\[[a-z-]+\] /.test(b))).toBe(true);
    expect(beats.at(-1)).toMatch(/^\[mischievously\]|^\[curious\]/);
    expect(out.body.text.match(/\[[^\]]+\]/g)!.length).toBe(beats.length);
  });

  it("capitalises at most one word per beat", () => {
    for (const beat of out.body.text.split("\n\n")) {
      const body = beat.replace(/^\[[^\]]+\]\s*/, "");
      const caps = body.split(/\s+/).filter((t) => /^[A-Z]{3,}[.,!?]*$/.test(t) && t !== "K-F-C");
      expect(caps.length).toBeLessThanOrEqual(1);
    }
  });

  it("formats each hook on its own with one tag", () => {
    expect(out.hooks.map((h) => h.part)).toEqual(["hook_A", "hook_B"]);
    expect(out.hooks[0]!.text).toBe("[curious] Would you go to Japan for Fah-mee-chee-kee?");
    expect(out.hooks[1]!.text).toBe("[matter-of-fact] Family-Mart sold two point six billion pieces.");
  });

  it("lists every change from the approved wording", () => {
    expect(out.body.changes.join("\n")).toMatch(/2006,? -> two thousand six/);
    expect(out.body.changes.join("\n")).toMatch(/split:/);
  });
});
