import type Anthropic from "@anthropic-ai/sdk";
import { checkWorld, drawsWorlds, joinDrawings, MAX_WORLD_PLACES, PaceSchema, type JoinedWorld, type LibraryDrawing, type LibraryEntry, type NewDrawing, type Pace, type World } from "@lore/shared";
import { z } from "zod";
import { cachedBlock, SONNET_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import type { PlanProject } from "./types";

/** The drawings of earlier videos. The Supabase version lives in apps/web/trigger; it only ever shows what this company may use. */
export interface DrawingLibrary {
  /** What there is, the company's own first, then what fits the words best. */
  find(words: string): Promise<LibraryEntry[]>;
  load(ids: string[]): Promise<LibraryDrawing[]>;
  /** After the video is planned: what was used again, and what is new. */
  keep(used: string[], fresh: NewDrawing[]): Promise<void>;
}

/** What a video is made of before anything is drawn for it. */
export interface Casting {
  pace?: Pace;
  /** how the camera behaves for this topic, one sentence */
  camera?: string;
  /** drawings from the library, by the names they have in this video */
  reused?: JoinedWorld & { drawings: LibraryDrawing[] };
  /** what is not in the library or the style, one line each; undefined = nobody looked */
  missing?: string[];
  /** for the plan's note, in plain words */
  notes: string[];
}

const Line = z.string().trim().min(1).max(240);
const SubmissionSchema = z.object({
  pace: PaceSchema,
  pace_reason: z.string().trim().min(1).max(160),
  camera: Line,
  reuse: z.array(z.object({ id: z.string().min(1), /** people only: the character of this style they are drawn on */ like: z.string().optional() })).max(30).default([]),
  missing: z.array(Line).max(30).default([]),
});

const BRIEF = `You are the casting director of an animated short. You read the script and decide two things before anybody draws or plans: how fast this video should feel, and what it is made of.

## The pace belongs to the topic
Not to the drawing style, and not to what would grab attention. Hear the narrator and the music in your head first.
- calm: sleep, studying, health, grief, meditation, nature, memory, anything a soft voice would read. Long quiet shots, slow even moves.
- steady: most explainers, how-tos, business and science stories. Clear and moving along, never rushed.
- lively: comedy, sport, scandals, chases, sales, food, launches, a story with a twist every few seconds. Quick cuts and big moves.
When in doubt between two, take the slower one.
"camera": one sentence for the shot planner about how the camera should behave for THIS topic: which kinds of moves and framings suit it and which would feel wrong ("Slow push-ins on faces and still wides, like watching somebody think; nothing that swoops").

## What it is made of
Go through the hooks and the script line by line. For each line: where does it happen, who is there, what thing is it about? For each of those places, people and objects:
1. The library has a drawing of exactly that: put its id in "reuse". A dentist is a dentist, whichever client it was first drawn for.
2. It does not: describe it in "missing", one line each, starting with "place:", "person:" or "object:".
Reuse only what really shows what the line says. A dentist's treatment room is not a doctor's office, and a pizzeria is not a bakery; a near miss goes in "missing". What is special to this client (their shop front, their product, their uniform) is only in the library if the entry is marked "this client's own".
3 to ${MAX_WORLD_PLACES - 2} places in all is right for most videos, reused and missing together, and every one must be needed by a line. Leave out people and things the style's own list already shows well.
For each reused PERSON also give "like": the character of this style whose face, hair and build fit them best.`;

const listed = (of: readonly { id: string; description: string }[]): string => of.map((e) => `- ${e.id}: ${e.description}`).join("\n");

/** The script as it is told, for whoever casts or draws. */
export const scriptText = (project: PlanProject): string =>
  [`Project: ${project.title} (${project.format})`, `Idea: ${project.idea}`, "", "## Hooks", ...project.hooks.map((h) => `- hook_${h.letter}: "${h.spoken}"`), "", "## Script", ...project.script.map((l, i) => `${i + 1}. ${l.line}`)].join("\n");

const KINDS = [["place", "Places"], ["person", "People"], ["object", "Objects"]] as const;
function castingPrompt(project: PlanProject, entries: readonly (LibraryEntry & { short: string })[], draws: boolean): string {
  const library = KINDS.flatMap(([kind, title]) => {
    const of = entries.filter((e) => e.kind === kind);
    return of.length ? [`### ${title}`, ...of.map((e) => `- ${e.short}: ${e.description}${e.own ? " (this client's own)" : ""}`)] : [];
  });
  const last = draws ? "Decide the pace, and what is reused and what is missing." : "Decide the pace. This style cannot take new drawings: leave reuse and missing empty.";
  return [scriptText(project), "", "## The library", ...(library.length ? library : ["(empty)"]), "", last].join("\n");
}

const system = (project: PlanProject): Anthropic.TextBlockParam[] => {
  const { sets, characters, props } = project.pack.catalog;
  return [cachedBlock(BRIEF), cachedBlock(`# What the style "${project.styleSlug}" already has\n\n### sets\n${listed(sets)}\n\n### characters\n${listed(characters)}\n\n### props\n${listed(props)}`)];
};

/** Only what this style can draw today: an old drawing may break a rule made since. */
function usable(d: LibraryDrawing, like: string | undefined, project: PlanProject): LibraryDrawing[] {
  const { catalog } = project.pack;
  const people = new Set(catalog.characters.map((c) => c.id));
  let { drawing } = d;
  if (drawing.kind === "person") {
    const on = [like, drawing.item.like].find((c) => c && people.has(c));
    if (!on) return [];
    drawing = { ...drawing, item: { ...drawing.item, like: on } };
  }
  const one = { id: d.id, drawing };
  const { world, names } = joinDrawings([one], catalog);
  return names[d.id] && checkWorld(world, catalog).length === 0 ? [one] : [];
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
export const spoken = (id: string): string => id.replace(/[_-]/g, " ");
const reusedNote = ({ places, people, objects }: World): string => {
  const parts = [places.length && count(places.length, "place", "places"), people.length && count(people.length, "person", "people"), objects.length && count(objects.length, "object", "objects")].filter(Boolean);
  return `Reused ${parts.join(", ")} from the library: ${[...places, ...people, ...objects].slice(0, 8).map((i) => spoken(i.id)).join(", ")}.`;
};

/** The library must never stop a video: when it does not answer, everything is drawn new. */
async function entriesOf(library: DrawingLibrary | undefined, words: string): Promise<LibraryEntry[]> {
  try {
    return (await library?.find(words)) ?? [];
  } catch (error) {
    console.error("drawing library not available:", error);
    return [];
  }
}

/** Decides the pace of a video and which earlier drawings it uses. Any failure means: the style's own pace, everything drawn new. */
export async function castVideo(project: PlanProject, client: ModelClient, library?: DrawingLibrary): Promise<Casting> {
  const draws = drawsWorlds(project.styleSlug);
  try {
    const entries = (draws ? await entriesOf(library, scriptText(project)) : []).map((e, i) => ({ ...e, short: `d${i + 1}` }));
    const byShort = new Map(entries.map((e) => [e.short, e]));
    const characters = new Set(project.pack.catalog.characters.map((c) => c.id));
    const { value } = await generateJson({
      client,
      model: SONNET_MODEL,
      system: system(project),
      prompt: castingPrompt(project, entries, draws),
      schema: SubmissionSchema,
      toolName: "submit_casting",
      toolDescription: "Submit the pace of the video, the drawings it uses again, and what still has to be drawn.",
      maxTokens: 4_000,
      check: ({ reuse }) => reuse.flatMap((r) => {
        const e = byShort.get(r.id);
        if (!e) return [`"${r.id}" is not in the library.`];
        return e.kind === "person" && !characters.has(r.like ?? "") ? [`${r.id} is a person: "like" must be one of ${[...characters].join(", ")}.`] : [];
      }),
    });
    const casting: Casting = { pace: value.pace, camera: value.camera, notes: [`Pace: ${value.pace}. ${value.pace_reason}`] };
    if (!draws) return casting;
    const likes = new Map(value.reuse.map((r) => [byShort.get(r.id)!.id, r.like]));
    const loaded = likes.size ? await library!.load([...likes.keys()]).catch((error: unknown) => { console.error("could not load drawings:", error); return []; }) : [];
    const drawings = loaded.flatMap((d) => usable(d, likes.get(d.id), project));
    const joined = joinDrawings(drawings, project.pack.catalog);
    const kept = drawings.filter((d) => joined.names[d.id]);
    const lost = [...likes.keys()].filter((id) => !joined.names[id]).map((id) => { const e = entries.find((x) => x.id === id)!; return `${e.kind}: ${e.description}`; });
    return {
      ...casting,
      ...(kept.length ? { reused: { ...joined, drawings: kept } } : {}),
      missing: [...value.missing, ...lost],
      notes: kept.length ? [...casting.notes, reusedNote(joined.world)] : casting.notes,
    };
  } catch (error) {
    console.error("casting failed:", error);
    return { notes: [] };
  }
}
