import type Anthropic from "@anthropic-ai/sdk";
import { checkWorld, drawsWorlds, MAX_WORLD_PLACES, mergeWorld, WorldPlaceSchema, WorldSchema, type World } from "@lore/shared";
import { z } from "zod";
import { cachedBlock, OPUS_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { scriptText, spoken, type Casting } from "./cast-world";
import type { PlanProject } from "./types";

/** How to draw, for whoever draws: the designer here, and the self-review and the revision when they draw again. */
export const DRAWING_RULES = `### How to draw
Everything is flat shapes, painted in order (later ones on top), on a plate 1080 wide and 1920 tall, y pointing DOWN. Never code, only data. Colours are roles, and the style turns each into its own paint, so never count on an exact hue: put a light role on a dark one, and "woodD", "metalD", "accentD" beside "wood", "metal", "accent" for the shaded side.
Shapes: box (x, y = top left; r rounds the corners), oval (x, y = middle), poly (points; soft = a smooth curve through them), line (points and a width w), use (one of your objects, standing at x, y, s times its size). n with dx, dy repeats a shape: shelves, tiles, windows, a row of chairs. plain = no outline, for details inside a bigger shape. lit = gives off light.

A place:
- The system paints the wall and the floor, which meet at y = 1290, each window's frame and sky, the board's frame, and for people "sit" and "behind" a desk or counter right across the picture (its top from y = 1212 to 1296, its front below), and for "lie" a bed (head end at x = 200, foot at 1080, mattress at y = 1180). Do not draw those yourself.
- back = on or against the wall. mid = standing on the floor just behind the people, its feet near y = 1370. front = things on the desk (standing at y = 1230 to 1285) or on its front. Leave front empty when people stand in the open.
- People are 650 tall: feet at y = 1400, heads between y = 740 and 940 (at a desk 100 lower), in the middle of the picture, x 300 to 780. They hide what is behind them, so put what tells the place apart at the sides and above y = 720, and let it be big. A door is 770 tall, a table top is 1120, a shelf holds things 60 to 140 tall.
- The frame shows x from about 80 to 1000. Let walls, racks and counters run on from x = -350 to 1430, because the camera moves.
- Fill it the way that place really looks: at least three things found ONLY there, plus the ordinary things round them, 25 to 70 shapes. A dentist has the reclined chair with its lamp, cabinets and a tooth poster; a warehouse has racks of cartons, a forklift and pallets. A room with a desk and a plant is nowhere.
- board = where a shot can write a sign (a name, a price, a number): a rectangle at least 300 x 140 between y = 340 and 690, that belongs there: a shop sign, a whiteboard, the side of a truck, a departures screen. Almost every place should have one.
- Never draw letters. Never a logo.

An object:
- held: the hand is at (0, 0) and the object is drawn round it, y negative upwards. A cup is 56 x 74, a phone 58 x 100, a big book 150 x 90.
- placed: it stands on (0, 0), its lowest edge at y = 0, everything above has a negative y. A crate is 190 x 130, a plant 180 x 330, a forklift 560 x 520.
- One clear silhouette first, then two to six details inside it. Exaggerate the part that tells what it is.

A person:
- "like" gives the face, hair, skin and build; outfit, color and hat the clothes. That is enough for a nurse, a courier or a judge.
- Somebody no uniform can show (a caveman, a knight, a pharaoh, a pirate, an alien) also gets "wear": shapes drawn on the style's own person, who then moves and acts like everybody else. Pick a "like" without glasses, beard or big hair, and leave hat out.
- wear on "head": (0, 0) is the middle of the face. The head runs from x = -100 to 100, its top is at y = -125, the chin at y = 115. Keep the face itself free (x -55 to 55, y -42 to 42): hair is a big shape over the top that ends above y = -50 plus locks down the sides, a beard starts at y = 45 and hangs well below the chin (the mouth is painted on top of it). Go 20 to 60 past the head all round, or nobody sees it.
- wear on "body": (0, 0) is the base of the neck, the shoulders at x = -100 and 100, the hips at y = 200. Collars, belts, straps, armour plates, a fur edge. Arms are drawn over it.
- wear on "back": the same measure, behind the whole person: a cape, long wild hair, wings, a quiver.
- One to three strong shapes per part, in colours that stand out from skin and clothes. A caveman: outfit "dress" in "wood", wild "woodD" hair on the head with a jagged edge and a full beard, a ragged "floor" fur edge across one shoulder on the body, and a club as a held object.

Things that go wrong: parts that do not touch (check that every lamp has a stand and every wheel an axle), detail the same colour as what it lies on, everything the same size, a thing standing in the middle where the people are, and furniture floating above the floor line.`;

const BRIEF = `You are the production designer of an animated short. Before anybody plans a shot, you read the script and draw the world it happens in. Every client gets their own: a bakery's video happens in THAT bakery, a law firm's in its offices, a study about sleep in a sleep lab. A video that reuses general rooms has failed.

## What to do
1. Go through the hooks and the script line by line. For each line: where does it happen, who is there, and what thing is it about?
2. Merge those into the places the video needs: 3 to ${MAX_WORLD_PLACES - 2} for most videos. Several lines can share a place. Name the exact kind of place ("the prep kitchen of a pizzeria before opening", not "a kitchen").
3. For a line about something nobody can see (memory, risk, growth, trust), draw a place that shows it: a wall of filing drawers for memory, a cliff edge for risk. Make it a picture, not a diagram.
4. List the objects the lines name or need, held or placed: 4 to 12. Draw each once, and use the placed ones in your places too.
5. Dress the people: when the line is about a job, take the style's character who fits best ("like") and give them that job's clothes. Two or three in the same uniform make a team. When a line needs somebody clothes cannot show, make that character with "wear". Leave out people the style's own characters already show.

The catalog below is what the style already has. Do not draw those again, and do not reuse their ids. Give each of yours a one-line description that says what it shows and for which moments, because the shot planner picks by it. At the end of a place's description add "Sign: " and what the board is.

${DRAWING_RULES}`;

export function designPrompt(project: PlanProject, casting: Pick<Casting, "reused" | "missing"> = {}): string {
  const { reused, missing } = casting;
  const have = reused && (["places", "people", "objects"] as const).flatMap((k) => reused.world[k].map((i) => `- ${k === "people" ? "person" : k.slice(0, -1)} ${i.id}: ${i.description}`));
  return [
    scriptText(project),
    ...(have ? ["", "## Already drawn", "These are in the video, finished. Do not draw them again and do not use their ids; you may stand the placed objects in your places with \"use\".", ...have] : []),
    ...(missing?.length ? ["", have ? "## Still missing: draw exactly these" : "## What the script needs", ...missing.map((m) => `- ${m}`)] : []),
    "",
    have ? "Draw what is missing now, and nothing else." : "Draw the world of this video now.",
  ].join("\n");
}

const system = (project: PlanProject): Anthropic.TextBlockParam[] => {
  const { sets, characters, props } = project.pack.catalog;
  const list = (of: readonly { id: string; description: string }[]) => of.map((e) => `- ${e.id}: ${e.description}`).join("\n");
  return [cachedBlock(BRIEF), cachedBlock(`# What the style "${project.styleSlug}" already has\n\n### sets\n${list(sets)}\n\n### characters\n${list(characters)}\n\n### props\n${list(props)}`)];
};

export interface WorldDesign {
  world?: World;
  /** the drawings that show this client's own look: no other company may get them */
  privateIds: string[];
  /** for the plan's note, in plain words */
  note?: string;
}

const PRIVATE = z.array(z.string()).max(40).default([]).describe("Ids of the drawings that show this client's own look: their shop front, product, uniform, mascot or anything a competitor should not have. General things (a dentist, a warehouse, a clock) are not in this list.");
const AloneSchema = WorldSchema.extend({ private_ids: PRIVATE });
/** With places from the library there may be none left to draw. */
const RestSchema = AloneSchema.extend({ places: z.array(WorldPlaceSchema).max(MAX_WORLD_PLACES).default([]) });

const drew = ({ places, people }: World): string => {
  const named = (of: readonly { id: string }[]): string => of.map((p) => spoken(p.id)).join(", ");
  return [places.length ? `Drew ${places.length} places for this script: ${named(places)}.` : "", people.length ? `New people: ${named(people)}.` : ""].filter(Boolean).join(" ");
};

/**
 * Draws the places, objects and people this script needs and the library does not have. The flat styles paint the
 * drawing as it is, the 3D ones give it depth. A retired style plans with its catalog. A design that stays invalid does
 * not stop the video: it goes on with what was reused, and the note says so.
 */
export async function designWorld(project: PlanProject, client: ModelClient, casting: Pick<Casting, "reused" | "missing"> = {}): Promise<WorldDesign> {
  if (!drawsWorlds(project.styleSlug)) return { privateIds: [] };
  const given = casting.reused?.world;
  const usable = given?.places.length ? given : undefined; // a world without a place cannot be saved
  if (usable && casting.missing?.length === 0) return { world: usable, privateIds: [] };
  const all = (world: World): World => mergeWorld(given, world) ?? world;
  const own = new Set([...(given?.places ?? []), ...(given?.people ?? []), ...(given?.objects ?? [])].map((i) => i.id));
  try {
    const { value } = await generateJson({
      client,
      model: OPUS_MODEL,
      system: system(project),
      prompt: designPrompt(project, casting),
      schema: usable ? RestSchema : AloneSchema,
      toolName: "submit_world",
      toolDescription: "Submit the places, objects and people drawn for this video.",
      maxTokens: 32_000,
      check: ({ private_ids: _, ...world }) => {
        const again = [...world.places, ...world.people, ...world.objects].filter((i) => own.has(i.id)).map((i) => `"${i.id}" is already drawn: leave it out, or give yours another id.`);
        if (again.length) return again;
        const whole = WorldSchema.safeParse(all(world as World));
        if (!whole.success) return whole.error.issues.slice(0, 10).map((i) => `Together with what is already drawn: ${i.path.join(".")}: ${i.message}`);
        return checkWorld(whole.data, project.pack.catalog).slice(0, 30);
      },
    });
    const { private_ids, ...drawn } = value;
    return { world: all(drawn as World), privateIds: private_ids, note: drew(drawn as World) };
  } catch (error) {
    const why = error instanceof Error ? error.message.split("\n")[0] : "error";
    console.error("design world failed:", error);
    return { ...(usable ? { world: usable } : {}), privateIds: [], note: `Could not draw places for this script (${why}); planned with ${usable ? "the reused drawings and " : ""}the style's own places.` };
  }
}
