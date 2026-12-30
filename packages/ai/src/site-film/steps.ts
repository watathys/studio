import { FilmEventSchema, type FilmEvent } from "@lore/shared";
import { z } from "zod";

/** The page as Atonom's browser shows it, without the browser's own tab bar. */
export const PAGE = { width: 1438, height: 900, tabBar: 86 } as const;

const Name = z.string().trim().min(1).max(120);
/** A page of the client's own site: never another site, so only a path. */
const Path = z.string().regex(/^\/(?!\/)[^\s\\]*$/, "a path on this site, like /pricing").max(300);

/** The only things the recorder can do. It is data, never code, so a model can choose the steps but not invent any. */
export const FilmActionSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("open"), path: Path }),
  z.object({ do: z.literal("click"), name: Name }),
  /** Moves the pointer to a button without pressing it: for what must not really happen. */
  z.object({ do: z.literal("point"), name: Name }),
  z.object({ do: z.literal("type"), field: Name, text: z.string().min(1).max(400) }),
  z.object({ do: z.literal("scroll"), to: Name }),
]);
export type FilmAction = z.infer<typeof FilmActionSchema>;

/** One stretch of film: what happens while one or more lines of the script are spoken. */
export const FilmSceneSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  seconds: z.number().min(1).max(30),
  actions: z.array(FilmActionSchema).max(6),
});
export type FilmScene = z.infer<typeof FilmSceneSchema>;

/**
 * Buttons that could cost money, reach other people, or lose something. Filming only ever points at them. It is a list
 * of words, so it errs on the side of pointing.
 */
const NEVER_PRESS =
  /\b(delete|remove|erase|clear|reset|pay|buy|purchase|order|checkout|subscribe|upgrade|billing|trial|cancel|deactivate|disconnect|sign ?out|log ?out|sign ?up|register|invite|send|publish|post|share|submit|generate|create podcast|confirm|save|export|download|install)\b/i;

export const isSafeToPress = (name: string): boolean => !NEVER_PRESS.test(name);

/** Turns every press that could do harm into pointing at it. */
export const safeScenes = (scenes: readonly FilmScene[]): FilmScene[] =>
  scenes.map((s) => ({ ...s, actions: s.actions.map((a) => (a.do === "click" && !isSafeToPress(a.name) ? { do: "point", name: a.name } : a)) }));

const Control = z.object({ kind: z.enum(["link", "button", "field"]), name: z.string(), path: z.string().optional() });
export const SeenPageSchema = z.object({ path: z.string(), title: z.string(), headings: z.array(z.string()), controls: z.array(Control), text: z.string() });
export type SeenPage = z.infer<typeof SeenPageSchema>;

/** What the recorder sends back when it only looked, and when it filmed. */
export const pagesOf = (events: unknown): SeenPage[] => z.object({ pages: SeenPageSchema.array().min(1) }).parse(events).pages;
export const filmedOf = (events: unknown): FilmEvent[] => z.object({ film: FilmEventSchema.array() }).parse(events).film;
