import { z } from "zod";
import { Id, Timestamp } from "./db/common";

/** Film of a client's website: what the recorder wrote down, the clips kept from it, and a clip inside a shot. */

/** Private bucket of the clips and their posters. */
export const SITE_CLIPS_BUCKET = "site-clips";

const Box = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export const FilmEventSchema = z.object({
  at: z.enum(["marker", "scene", "open", "click", "point", "type", "scroll", "missed", "end"]),
  /** Since the clock started. In a clip: since its first frame. */
  ms: z.number().nonnegative(),
  scene: z.string().optional(),
  /** x, y, width, height on the page */
  box: Box.nullish(),
});
export type FilmEvent = z.infer<typeof FilmEventSchema>;

/** A clip playing in a shot, over the shot's own scene. */
export const FootageSchema = z.object({
  clip: Id,
  /** Inside SITE_CLIPS_BUCKET. */
  path: z.string().min(1).max(300),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** The clip's length. */
  seconds: z.number().positive(),
  /** Where in the clip the shot starts, in seconds. */
  from: z.number().nonnegative(),
  /** How fast it plays: 1 is as filmed. */
  rate: z.number().min(0.5).max(3),
  /** Whether it comes in, or goes out, in this shot. A clip can run on through several. */
  enters: z.boolean(),
  leaves: z.boolean(),
  events: z.array(FilmEventSchema).max(60),
});
export type Footage = z.infer<typeof FootageSchema>;

/** One stretch of film of a brand's website, kept to use again. */
export const SiteClipSchema = z.object({
  id: Id,
  brand_id: Id,
  project_id: Id.nullable(),
  description: z.string().min(1).max(300),
  page_path: z.string().max(300),
  signed_in: z.boolean(),
  video_path: z.string(),
  poster_path: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  seconds: z.number().positive(),
  events: z.array(FilmEventSchema),
  uses: z.number().int().nonnegative(),
  removed_at: Timestamp.nullable(),
  created_at: Timestamp,
});
export type SiteClip = z.infer<typeof SiteClipSchema>;

export const LoginStatusSchema = z.enum(["pending", "validated", "failed", "needs_person"]);
export type LoginStatus = z.infer<typeof LoginStatusSchema>;

/** The demo login a client gave. Atonom holds the username and password; this is only its number there. */
export const BrandLoginSchema = z.object({
  brand_id: Id,
  login_id: z.string(),
  login_url: z.string().max(500),
  status: LoginStatusSchema,
  created_at: Timestamp,
  updated_at: Timestamp,
});
/** What a client types in Settings. The username and password go on to Atonom and are kept nowhere else. */
export const DemoLoginSchema = z.object({
  login_url: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`))
    .refine((v) => {
      const url = URL.canParse(v) ? new URL(v) : null;
      return url?.protocol === "https:" && !url.username && !url.password && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i.test(url.hostname);
    }, "Give the full address of your sign-in page, like https://yoursite.com/login."),
  username: z.string().trim().min(1, "Fill in the username or email.").max(200),
  password: z.string().min(1, "Fill in the password.").max(200),
});
export type DemoLogin = z.input<typeof DemoLoginSchema>;

export type BrandLogin = z.infer<typeof BrandLoginSchema>;
