import { AdLookSchema, type AdLook, type AdMoment, type ShotList } from "@lore/shared";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { cachedBlock, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import type { AdDesign, AdScript, AdTools } from "./design-ad";
import { stageRules } from "./design-rules";
import { DesignLookSchema, DesignMomentSchema, brokenElements, withFiles, withPictures } from "./design-schema";

/** What the drawing side does for an ad that is changed: check it, and lay it on its music again. */
export type AdEditTools = AdTools & { build(design: AdDesign): ShotList };

export const EditSchema = z.object({
  shot: z.string(),
  moment: DesignMomentSchema.nullable().describe("The whole moment as it should be now. Null takes it out."),
  notes: z.array(z.string()).describe("The ids of the notes this answers. Empty when there are none."),
  says: z.string().trim().min(1).max(300).describe("What changed, in one plain sentence for the client."),
});
export const LookEditSchema = z.object({ look: DesignLookSchema, notes: z.array(z.string()), says: z.string().trim().min(1).max(300) });
export const EditsSchema = z.object({ edits: z.array(EditSchema), look: LookEditSchema.nullable().describe("The whole look, when the letters, the way things land, the finger or the song change. Null to keep it.") });
type Edits = z.infer<typeof EditsSchema>;

const MAX_TOKENS = 32_000;

const shotsOf = (list: ShotList) => list.shots.flatMap((s) => (s.ad ? [{ id: s.id, moment: s.ad }] : []));
/** The ad as its designer knows it. */
export const designOf = (list: ShotList): AdDesign => ({ look: lookOf(list), moments: shotsOf(list).map((s) => s.moment) });
const lookOf = (list: ShotList): AdLook => {
  if (!list.ad) throw new Error("this is not a spec ad");
  return list.ad;
};

function editedDesign(list: ShotList, { edits, look }: Edits): AdDesign {
  const { pictures } = withPictures(shotsOf(list).map((s) => s.moment));
  const by = new Map(edits.map((e) => [e.shot, e]));
  const moments = shotsOf(list).flatMap(({ id, moment }): AdMoment[] => {
    const edit = by.get(id);
    if (!edit) return [moment];
    return edit.moment ? [withFiles(edit.moment, pictures)] : [];
  });
  return { look: AdLookSchema.parse({ ...(look?.look ?? lookOf(list)), name: lookOf(list).name }), moments };
}

function shotProblems(list: ShotList, { edits }: Edits, icons: readonly string[]): string[] {
  const shots = shotsOf(list);
  const { pictures } = withPictures(shots.map((s) => s.moment));
  return edits.flatMap((e, i) => {
    if (!shots.some((s) => s.id === e.shot)) return [`There is no moment "${e.shot}".`];
    if (edits.findIndex((o) => o.shot === e.shot) !== i) return [`Moment ${e.shot} is edited twice. Put it in one edit.`];
    if (!e.moment) return e.shot === shots.at(-1)!.id ? ["The last moment cannot be taken out."] : [];
    return brokenElements(e.moment, pictures, icons).map((p) => `Moment ${e.shot}: ${p}`);
  });
}

export type EditRequest<T extends Edits> = {
  list: ShotList;
  tools: AdEditTools;
  client: ModelClient;
  model: Anthropic.Model;
  /** What the editor is there for. How the stage works is added. */
  rules: string;
  prompt: Anthropic.ContentBlockParam[];
  schema: z.ZodType<T>;
  /** For an ad we design ourselves. A client's note may ask for more words than we would use. */
  script?: AdScript;
  check?: (value: T) => string[];
};

/** Lets a model change some moments of an ad. The rest of it stays exactly as it was. */
export async function editAd<T extends Edits>({ list, tools, client, model, rules, prompt, schema, script, check }: EditRequest<T>): Promise<{ value: T; list: ShotList | null }> {
  const shots = shotsOf(list);
  const { moments } = withPictures(shots.map((s) => s.moment));
  // A fault that was there before is not this editor's to answer for.
  const before = new Set(tools.problems({ look: lookOf(list), moments: shots.map((s) => s.moment) }, script));
  const { value } = await generateJson({
    client,
    model,
    system: [cachedBlock(`${rules}\n\n${stageRules(tools.icons)}`)],
    prompt: [{ type: "text", text: `The ad, in the order it is shown:\n${JSON.stringify({ look: list.ad, moments: moments.map((m, i) => ({ shot: shots[i]!.id, ...m })) })}` }, ...prompt],
    schema,
    toolName: "submit_edits",
    toolDescription: "Hand in the changes.",
    check: (v) => {
      const wrong = [...shotProblems(list, v, tools.icons), ...(check?.(v) ?? [])];
      return wrong.length ? wrong : tools.problems(editedDesign(list, v), script).filter((p) => !before.has(p));
    },
    maxRetries: 3,
    maxTokens: MAX_TOKENS,
  });
  const changed = value.edits.length > 0 || value.look !== null;
  return { value, list: changed ? tools.build(editedDesign(list, value)) : null };
}
