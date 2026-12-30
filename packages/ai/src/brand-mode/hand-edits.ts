import { MAX_CORRECTION_CHARS, type BrandBrief } from "@lore/shared";

type EditablePart = Exclude<keyof BrandBrief, "name" | "heard" | "corrections">;
export type HandEdit = { part: EditablePart; removed: string[]; added: string[] };

const PARTS: Record<EditablePart, { label: string; lines: (brief: BrandBrief) => string[] }> = {
  what_it_is: { label: "what it is", lines: (b) => [b.what_it_is] },
  who_its_for: { label: "who it is for", lines: (b) => [b.who_its_for] },
  show_off: { label: "why people use it", lines: (b) => b.show_off },
  pillars: { label: "the angles", lines: (b) => b.pillars.flatMap((p) => [p.name, p.description, p.example]) },
  jobs: { label: "the moments people reach for it", lines: (b) => b.jobs.flatMap((j) => [j.moment, j.job, j.struggle, j.instead, j.fix]) },
  surprising_angle: { label: "the angle that stops a scroll", lines: (b) => [b.surprising_angle] },
  facts: { label: "the facts", lines: (b) => b.facts.map((f) => f.fact) },
  tone: { label: "how it sounds", lines: (b) => [b.tone] },
  audience_words: { label: "words the audience uses", lines: (b) => b.audience_words },
  claims_to_avoid: { label: "claims to avoid", lines: (b) => b.claims_to_avoid },
};

/** These say something about the product or its people, so changing one can make another part wrong. */
const SAYS_SOMETHING = new Set<EditablePart>(["what_it_is", "who_its_for", "show_off", "pillars", "jobs", "surprising_angle", "facts"]);
export const isAboutProduct = ({ part }: HandEdit): boolean => SAYS_SOMETHING.has(part);

/** What the founder changed in the brief by hand, part by part. */
export function handEdits(before: BrandBrief, after: BrandBrief): HandEdit[] {
  return (Object.keys(PARTS) as EditablePart[]).flatMap((part) => {
    const [was, is] = [PARTS[part].lines(before).filter(Boolean), PARTS[part].lines(after).filter(Boolean)];
    const removed = was.filter((line) => !is.includes(line));
    const added = is.filter((line) => !was.includes(line));
    return removed.length || added.length ? [{ part, removed, added }] : [];
  });
}

const quoted = (lines: readonly string[]) => lines.map((l) => `"${l.replace(/\s+/g, " ")}"`).join(", ");

/** One edit as a correction to remember. */
export function editNote({ part, removed, added }: HandEdit): string {
  const said = [removed.length ? `took out ${quoted(removed)}` : "", added.length ? `put in ${quoted(added)}` : ""].filter(Boolean).join(" and ");
  return `In ${PARTS[part].label}, ${said}.`.slice(0, MAX_CORRECTION_CHARS);
}

/** Lines the founder took out that are back in the same part. */
export function broughtBack(brief: BrandBrief, edits: readonly HandEdit[]): string[] {
  return edits.flatMap(({ part, removed }) => {
    const now = PARTS[part].lines(brief);
    return removed.filter((line) => now.includes(line)).map((line) => `${part}: the founder took out "${line}". Leave it out.`);
  });
}
