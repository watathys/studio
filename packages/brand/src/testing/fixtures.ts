import { randomUUID } from "node:crypto";
import { PostOptionsSchema, type Brand, type BrandBrief, type BrandItem, type ItemPost, type SourceDoc } from "@lore/shared";

/**
 * Real facts about the creator's own products, so the end-to-end test runs on them.
 * Kazzi Soda: read from https://homesodabar.com on 2026-12-04 (the home page text) and the portfolio.
 * Junbi: from the portfolio's case study (the website is a browser-built app, so the brief is read from the repo's
 * README in production; the text here stands in for it).
 */

export const KAZZI_SOURCES: SourceDoc[] = [
  {
    kind: "page",
    url: "https://www.homesodabar.com/",
    title: "Home",
    chars: 0,
    text: `Discover the best dirty soda recipes, syrup ratios, and ingredients. Get the Original Dirty Soda Deck with 52 viral recipes and video tutorials to make the perfect dirty soda at home.
The Original Dirty Soda Deck
Get 52 of the internet's most viral dirty soda recipes on premium physical cards, complete with QR video tutorials that show you exactly how to build each drink
50+ viral combos that are tested and easy to remake.
Scan-to-watch tutorials on every card so you can follow the pour
Minimal ingredients built around staples you already have, not a giant wall of syrups
Scan the card. Watch the pour. Master the recipe
The Dirty Soda Deck makes the perfect pour effortless: pull a card, scan the video tutorial, and mix a soda-shop-level drink without the endless scrolling or trial and error
From creamy Dr Pepper favorites to bright Sprite mixes, every card is built around proven flavor combinations you'll want to drink again.
Inside the Original Dirty Soda Deck: Physical recipe cards, QR tutorials, and 52 viral drinks you can make at home.
Pink Lagoon, The Millionaire, Golden Hour, Baja Gold, Toasted Root Beer. Plus 47 more cards with video tutorials, tested ratios, and zero-guesswork pours in the full deck.`,
  },
  {
    kind: "page",
    url: "https://www.homesodabar.com/about",
    title: "About",
    chars: 0,
    text: "Kazzi Soda is a dirty soda recipe card deck, a cocktail-recipe-card idea applied to dirty soda. Designed by Thys: he designed the deck, found the manufacturers, worked through the production costs and launched it. Sold on Etsy and at homesodabar.com.",
  },
].map((d) => ({ ...d, kind: d.kind as SourceDoc["kind"], chars: d.text.length }));

export const KAZZI_BRIEF: BrandBrief = {
  name: "Kazzi Soda",
  what_it_is: "A deck of 52 dirty soda recipe cards with a QR video tutorial on every card, sold on Etsy and homesodabar.com.",
  who_its_for: "People who want a fun, café-style drink at home without alcohol or a wall of syrups.",
  jobs: [
    {
      moment: "Friends are coming over in an hour and there is nothing to offer but water",
      job: "Put something fun in everyone's hand without a bar cart",
      struggle: "Staring into the fridge, about to hand out plain cans of soda and apologise for it",
      instead: "Buy a bottle of wine or a pack of sodas on the way home",
      fix: "Pick a card, mix a few staples, and follow the QR video on the card",
      evidence: "inferred",
    },
    {
      moment: "Saw a dirty soda on TikTok and wants to make it at home",
      job: "Make the café drink without buying a wall of syrups",
      struggle: "The recipe online needs six syrups they will use once",
      instead: "Drive to the soda shop and pay for it every time",
      fix: "52 recipes built on a few flexible syrups and staples",
      evidence: "source",
    },
    {
      moment: "Looking for a gift for a friend who does not drink",
      job: "Find a present that feels like a treat, not a compromise",
      struggle: "Every 'party' gift is about alcohol",
      instead: "A candle or a gift card",
      fix: "A deck of recipe cards that works like a cocktail menu without the alcohol",
      evidence: "inferred",
    },
  ],
  audience_words: ["dirty soda", "mocktail", "soda run", "treat yourself", "sober curious"],
  corrections: [],
  heard: [],
  surprising_angle: "Dirty soda is a cocktail menu for people who do not drink, so we made it a deck of recipe cards.",
  pillars: [
    { name: "Pour it", description: "One card, one drink, made start to finish with staples you already have.", example: "A tired mum makes one cold drink after bedtime." },
    { name: "Behind the deck", description: "How a recipe card deck gets designed, sourced, costed and launched.", example: "The day the first printed deck came back wrong." },
    { name: "Soda lore", description: "Where fizzy drinks, syrups and the soda-shop culture came from.", example: "How a pharmacist sold the first fizzy drink." },
  ],
  show_off: ["Pick a card and make that drink at home", "Scan the card for a video of how it is made"],
  tone: "Playful and warm, like a friend behind a soda bar who loves explaining.",
  claims_to_avoid: ["That dirty soda is healthier than other drinks", "That the recipes are the original recipes of any café or brand", "Any sales or customer numbers"],
  facts: [
    { fact: "The deck has 52 recipes on physical cards, each with a QR video tutorial.", source: "https://www.homesodabar.com/" },
    { fact: "Recipes use a few flexible syrups and staples, not a wall of syrups.", source: "https://www.homesodabar.com/" },
    { fact: "Cards include Pink Lagoon, The Millionaire, Golden Hour, Baja Gold and Toasted Root Beer.", source: "https://www.homesodabar.com/" },
    { fact: "It was designed by Thys, who also sourced the manufacturers and worked through the production costs.", source: "https://www.homesodabar.com/about" },
    { fact: "The deck is sold on Etsy and homesodabar.com.", source: "https://www.homesodabar.com/about" },
  ],
};

export const JUNBI_SOURCES: SourceDoc[] = [
  {
    kind: "readme",
    url: "https://github.com/junbi/junbi/blob/main/README.md",
    title: "README.md",
    text: `# Junbi
Junbi converts study notes, Quizlets and PDFs into AI-generated podcasts, so students can review while walking, commuting or working out.
Most study tools assume students are sitting at a desk with their eyes on a screen. Junbi makes review useful during commutes.
Built solo, in January 2026, at the BYU Sandbox startup incubator, with SQL, Cursor, Supabase, Xcode and Vercel.
It is free for students. Class-specific podcasts are made from the student's own material.`,
    chars: 0,
  },
  {
    kind: "doc",
    url: "https://github.com/junbi/junbi/blob/main/docs/story.md",
    title: "docs/story.md",
    text: `The first launch brought in almost no sign ups. Was it the product or how it was introduced? The UX was simplified, the product made free, and class-specific podcasts were made from students' own material. A hyper-specific, targeted campaign with relevant flyers made the difference. People signed up but did not find the main feature, so the interface was rebuilt around the core action. Growth happened on a $30 marketing budget.`,
    chars: 0,
  },
].map((d) => ({ ...d, kind: d.kind as SourceDoc["kind"], chars: d.text.length }));

export const JUNBI_BRIEF: BrandBrief = {
  name: "Junbi",
  what_it_is: "An app that turns a student's notes, Quizlets and PDFs into AI-generated podcasts to study with, free for students.",
  who_its_for: "College students who want to review on the move, when they cannot look at a screen.",
  jobs: [
    {
      moment: "Walking to an 8 a.m. class with a quiz first thing",
      job: "Get one more review in before the quiz",
      struggle: "Reading flashcards while walking, eyes down, walking into people",
      instead: "Skim notes on the phone between steps, or skip the review",
      fix: "Listen to a podcast made from their own notes, eyes up",
      evidence: "source",
    },
    {
      moment: "The night before a final, too tired to read another page",
      job: "Go over the whole unit one more time",
      struggle: "Rereading the same paragraph three times and nothing sticks",
      instead: "Pull an all-nighter with energy drinks",
      fix: "Turn the PDFs into a podcast and listen in bed or on a walk",
      evidence: "inferred",
    },
    {
      moment: "At the gym between sets",
      job: "Use dead time for studying",
      struggle: "Guilt about the exam while scrolling between sets",
      instead: "Music, and the guilt",
      fix: "A class-specific podcast from their Quizlets in their earbuds",
      evidence: "source",
    },
  ],
  audience_words: ["cramming", "finals week", "I blanked", "pulling an all-nighter", "my notes"],
  corrections: [],
  heard: [],
  surprising_angle: "Most study tools assume you are at a desk with your eyes on a screen, but most of a student's day is spent walking.",
  pillars: [
    { name: "Study on the move", description: "How to review class material while walking, commuting or working out.", example: "A student learns a whole chapter on the walk to class." },
    { name: "Building Junbi", description: "A solo founder's honest build-in-public story: launches, failures and rebuilds.", example: "The launch day when nobody signed up." },
    { name: "How we learn", description: "The history and science of studying, from flashcards to audio.", example: "How one teacher came up with flashcards." },
  ],
  show_off: ["Turn your own notes into a podcast", "Paste a Quizlet and listen to it"],
  tone: "Honest, friendly and a little self-deprecating, like a student who built the thing he wished he had.",
  claims_to_avoid: ["That Junbi improves grades", "Any user numbers other than those the founder gives in a note", "Comparisons with named study apps"],
  facts: [
    { fact: "Junbi turns notes, Quizlets and PDFs into AI-generated podcasts.", source: "https://github.com/junbi/junbi/blob/main/README.md" },
    { fact: "It is free for students, with class-specific podcasts made from their own material.", source: "https://github.com/junbi/junbi/blob/main/README.md" },
    { fact: "It was built solo at the BYU Sandbox startup incubator in January 2026.", source: "https://github.com/junbi/junbi/blob/main/README.md" },
    { fact: "The first launch brought almost no sign ups, until a targeted flyer campaign and a simpler, free product.", source: "https://github.com/junbi/junbi/blob/main/docs/story.md" },
  ],
};

export function makeBrand(over: Partial<Brand> & Pick<Brand, "name">): Brand {
  const now = new Date("2026-12-04T12:00:00Z").toISOString();
  return {
    id: randomUUID(),
    workspace_id: randomUUID(),
    created_by: randomUUID(),
    source_kind: "website",
    source_url: "https://example.com",
    github_installation_id: null,
    github_repo: null,
    style_version_id: randomUUID(),
    voice_id: null,
    post_time: "18:00",
    timezone: "America/Denver",
    post_trial: true,
    past_results: null,
    created_at: now,
    updated_at: now,
    ...over,
  };
}

export function makeItem(brandId: string, over: Partial<BrandItem> = {}): BrandItem {
  const now = new Date("2026-12-04T12:00:00Z").toISOString();
  return {
    id: randomUUID(),
    brand_id: brandId,
    brief_id: randomUUID(),
    slot: 0,
    scheduled_for: null,
    kind: "howto",
    pillar: 0,
    title: "A title",
    idea: "An idea that is long enough to be one.",
    hook_draft: { spoken: "A hook", on_screen: "Hook" },
    length_s: 40,
    founder_note: "",
    purpose: null,
    status: "idea",
    revision_rounds: 0,
    project_id: null,
    chosen_hook: null,
    hook_spoken: null,
    hook_formula: null,
    caption: "",
    final_render_id: null,
    final_started_at: null,
    post_id: null,
    note: null,
    posted_at: null,
    created_at: now,
    updated_at: now,
    ...over,
  };
}

export function makePost(itemId: string, over: Partial<ItemPost> = {}): ItemPost {
  const now = new Date("2026-12-04T12:00:00Z").toISOString();
  return {
    id: randomUUID(),
    item_id: itemId,
    brand_id: randomUUID(),
    platform: "instagram",
    social_account_id: randomUUID(),
    status: "scheduled",
    options: PostOptionsSchema.parse({}),
    publish_token: null,
    attempts: 0,
    note: null,
    post_id: null,
    posted_at: null,
    created_at: now,
    updated_at: now,
    ...over,
  };
}
