import { z } from "zod";

/** What a video is for. It is asked before any idea is written, and decides which kinds of video get made. */
export const PurposeSchema = z.enum(["new_customers", "views", "ad", "spec_ad", "launch", "how_it_works", "whats_new"]);
export type Purpose = z.infer<typeof PurposeSchema>;

export const AudienceSchema = z.enum(["strangers", "customers"]);
export type Audience = z.infer<typeof AudienceSchema>;

export const AUDIENCES: Readonly<Record<Audience, { label: string; hint: string; purposes: readonly Purpose[] }>> = {
  strangers: { label: "People who don't know you yet", hint: "They have never heard of you.", purposes: ["new_customers", "views", "ad", "spec_ad", "launch"] },
  customers: { label: "People who already know you", hint: "They use it, or are about to.", purposes: ["how_it_works", "whats_new"] },
};

type PurposeInfo = {
  label: string;
  hint: string;
  /** What the writers are told. */
  brief: string;
  /** Needs the founder to say what is new, because no source can know. */
  asksNews: boolean;
};

export const PURPOSES: Readonly<Record<Purpose, PurposeInfo>> = {
  new_customers: {
    label: "Get new customers",
    hint: "Tips and stories from their life, and videos that show your product solving it.",
    brief: "Win new customers. The viewer has the problem and has never heard of the product. By the end they should want to try it.",
    asksNews: false,
  },
  views: {
    label: "Get lots of views",
    hint: "Stories and tips people want to share. Fully animated, your product only at the end.",
    brief: "Reach as many people as possible. It must be worth watching and sharing for someone who never becomes a customer. The product gets one short mention at the end.",
    asksNews: false,
  },
  ad: {
    label: "Run it as an ad",
    hint: "The problem, your product fixing it, and one clear thing to do next.",
    brief: "A paid ad. The problem in the first line, the product fixing it by the middle, and one clear thing to do at the end. No slow start and no side story.",
    asksNews: false,
  },
  spec_ad: {
    label: "Make a spec ad",
    hint: "Your product at work in one smooth animation, with hardly any words and its own song.",
    brief: "A spec ad, like the ones motion designers make: one flowing animation without cuts, with the product redrawn from its real screens and moving to its own song. No narrator and hardly any words: it shows which trouble the product takes away and what is better after. Not a story.",
    asksNews: false,
  },
  launch: {
    label: "Launch something",
    hint: "Tell people about a new product or feature.",
    brief: "Launch something new to people who do not know the brand. Say what is new, who it is for and what they can do now that they could not do before.",
    asksNews: true,
  },
  how_it_works: {
    label: "Show how it works",
    hint: "Step by step, with your real product on screen.",
    brief: "Show how to use the product, one task per video, step by step on the real screens. The viewer should be able to do it themselves straight after.",
    asksNews: false,
  },
  whats_new: {
    label: "Tell them what's new",
    hint: "A change they can use today.",
    brief: "Tell people who already use the product what is new, and how to use it today. They know the product, so do not introduce it.",
    asksNews: true,
  },
};

export const MIN_NEWS = 10;
export const MAX_NEWS = 1000;

/** What "Write ideas" sends, and the payload of a `calendar` job. Jobs queued before purposes existed have none. */
export const IdeasRequestSchema = z.object({ purpose: PurposeSchema, news: z.string().trim().max(MAX_NEWS).default("") }).refine((r) => !PURPOSES[r.purpose].asksNews || r.news.length >= MIN_NEWS, { message: "Say what is new first, in a sentence or two.", path: ["news"] });
export type IdeasRequest = z.infer<typeof IdeasRequestSchema>;
export const CalendarJobPayloadSchema = z.union([IdeasRequestSchema, z.object({}).strict().transform(() => null)]);
