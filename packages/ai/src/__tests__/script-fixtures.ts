import { BrandBriefSchema, type BrandBrief } from "@lore/shared";

/** A made-up client: an app that answers the phone for small shops. */
export const BRIEF: BrandBrief = BrandBriefSchema.parse({
  name: "Ringo",
  what_it_is: "An app that answers a shop's phone when nobody can.",
  who_its_for: "Owners of small shops who work with their hands.",
  jobs: [
    { moment: "Both hands full and the phone rings", job: "Not lose the customer", struggle: "It rings out", instead: "Call back at night", fix: "Ringo answers", evidence: "inferred" },
  ],
  surprising_angle: "The missed call costs more than the rent.",
  pillars: [
    { name: "Missed calls", description: "What a call that nobody picks up really costs." },
    { name: "Shop life", description: "What a working day in a small shop looks like." },
    { name: "How it works", description: "What Ringo does when the phone rings." },
  ],
  tone: "Dry and friendly.",
  claims_to_avoid: ["Never misses a call"],
  facts: [{ fact: "Ringo answers the phone and takes a message.", source: "https://ringo.example" }],
});
