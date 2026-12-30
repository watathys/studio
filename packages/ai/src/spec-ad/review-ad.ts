import type { ShotList } from "@lore/shared";
import type Anthropic from "@anthropic-ai/sdk";
import { createAnthropicClient, HEAD_WRITER_MODEL, type ModelClient } from "../clients/anthropic";
import { imageBlock } from "../planner/critique";
import type { StillSheet } from "../planner/types";
import { inert } from "../prompt-text";
import type { AdScript } from "./design-ad";
import type { ProductPicture } from "./design-schema";
import { designOf, editAd, EditsSchema, type AdEditTools } from "./edit-ad";

export type RepairOptions = { client?: ModelClient; log?: (message: string, data?: Record<string, unknown>) => void };

/** Each round gives back only the moments that change, so it is short. */
const REPAIR_ROUNDS = 4;

const KEEP = "Give a changed moment whole, and keep its ids, so that everything still comes from the moment before and goes on to the next. Take no moments out. Notes stay empty.";

const REPAIR = `You designed a spec ad in numbers. A ruler was laid along it and found faults. Repair every one of them, and change nothing else. ${KEEP}`;

const REVIEW = `You designed a spec ad in numbers and now see it for the first time: one still of every moment, taken when things have landed. Look at each one the way a stranger on a phone would, with the sound off, and repair what is wrong.

You also see the real product. A customer has to recognise it: compare every screen, card and button in the ad with it, and correct colours, corners and buttons that are not like the real ones. Take out what looks like a screen of the product but is on none of its pictures, and what the product does not have.

Then ask what a stranger knows after seeing it once: which trouble it takes away, and what is better for them after. If that is not clear, sharpen the opening line, the line that says what it is worth, or the moment after it. Never take those out.

Look for: words that are cut off, too small, or lost on what is behind them. Things that stand on each other or hang half off a card. A shape nobody would recognise. Anything that looks like a cartoon or a toy. Everything pushed to one side, or so small that it is lost. Two moments in a row that look the same. A line that says what the picture shows already: take the line out. An empty card, or a field with a placeholder in it. A symbol for an idea, such as a light bulb.

Empty space around the one thing on screen is meant to be there. Do not fill it.

Change only what needs it: a good ad gets no edits at all. ${KEEP}`;

type Asked = { rules: string; prompt: Anthropic.ContentBlockParam[] };
async function repairWith(list: ShotList, script: AdScript, tools: AdEditTools, client: ModelClient, { rules, prompt }: Asked): Promise<{ list: ShotList; says: string } | null> {
  const { value, list: next } = await editAd({
    list, script, tools, client, rules, prompt,
    model: HEAD_WRITER_MODEL,
    schema: EditsSchema,
    check: (v) => (v.edits.some((e) => e.moment === null) ? ["Do not take moments out. Repair them."] : []),
  });
  return next && { list: next, says: [...value.edits, ...(value.look ? [value.look] : [])].map((e) => e.says).join(" ") };
}

/**
 * Has the designer repair what the ruler finds. What is left after a few rounds is a matter of looks, and the review
 * sees it.
 */
export async function repairAd(list: ShotList, script: AdScript, tools: AdEditTools, { client = createAnthropicClient(), log }: RepairOptions = {}): Promise<ShotList> {
  let ad = list;
  for (let round = 0; round < REPAIR_ROUNDS; round++) {
    const faults = tools.problems(designOf(ad), script);
    if (!faults.length) return ad;
    const repaired = await repairWith(ad, script, tools, client, { rules: REPAIR, prompt: [{ type: "text", text: `The faults:\n${faults.map((f) => `- ${f}`).join("\n")}` }] });
    if (!repaired) break;
    ad = repaired.list;
  }
  const left = tools.problems(designOf(ad), script);
  if (left.length) log?.("some of the ad could be laid out better", { left });
  return ad;
}

/** Lets the designer look at the drawn ad once and repair it. Null when it is good as it is. */
export const reviewAd = (list: ShotList, script: AdScript, sheets: readonly StillSheet[], pictures: readonly ProductPicture[], tools: AdEditTools, { client = createAnthropicClient() }: RepairOptions = {}): Promise<{ list: ShotList; says: string } | null> =>
  repairWith(list, script, tools, client, {
    rules: REVIEW,
    prompt: [...pictures.flatMap((p): Anthropic.ContentBlockParam[] => [
      { type: "text", text: `The real product: ${inert(p.shows)}` },
      imageBlock({ mediaType: "image/jpeg", data: p.image }),
    ]), ...sheets.flatMap((sheet): Anthropic.ContentBlockParam[] => [
      { type: "text", text: `The ad. Stills, ${sheet.columns} in a row, from left to right and then down: ${sheet.tiles.map((t) => t.shot_id).join(", ")}.` },
      imageBlock(sheet.image),
    ])],
  });
