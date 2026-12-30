import { konbiniStory } from "./konbini";
import { officeHowTo } from "./office";
import { streetHook } from "./street";
import { shopStory } from "./shop";
import { flatStory } from "./flat";
import { valleyStory } from "./valley";

const SHARED_PLACES = { shop: "shop", office: "office", street: "street", home: "living_room", cafe: "cafe", open: "park", show: "stage", board: "idea_wall", trade: "workshop" };
export const midCenturyStory = flatStory("mid-century", { owner: "shop_owner", helper: "maker_woman", customer: "customer_woman", expert: "builder", boss: "boss", kid: "kid" }, SHARED_PLACES);
export const existentialStory = flatStory("existential", { owner: "shopkeeper", helper: "violet_woman", customer: "coral_dress", expert: "builder", boss: "old_boss", kid: "kid" }, { ...SHARED_PLACES, street: "night_street", open: "dusk_field", show: "spotlight", board: "night_grid" });
export const impastoStory = flatStory("impasto", { owner: "merchant", helper: "painter", customer: "red_coat", expert: "worker", boss: "banker", kid: "girl" }, SHARED_PLACES);
export const rubberHoseStory = flatStory("rubber-hose", { owner: "apple_grocer", helper: "bulb_maker", customer: "blossom", expert: "bear_builder", boss: "moneybag_boss", kid: "egg_kid" }, SHARED_PLACES);
export const stickFigureStory = flatStory("stick-figure", { owner: "shopkeeper", helper: "maker", customer: "customer", expert: "builder", boss: "boss", kid: "kid" }, SHARED_PLACES);
export const paperStory = flatStory("paper-pop-up", { owner: "shopkeeper", helper: "inventor", customer: "neighbour", expert: "builder", boss: "mayor", kid: "kid" }, SHARED_PLACES);
export const watercolorStory = flatStory("watercolor", { owner: "grocer", helper: "gardener", customer: "rose", expert: "carpenter", boss: "landlord", kid: "child" }, SHARED_PLACES);
export const retroAnimeStory = flatStory("retro-anime", { owner: "shopkeeper", helper: "pilot", customer: "idol", expert: "mechanic", boss: "rival", kid: "kid" }, SHARED_PLACES);
export const woodblockStory = flatStory("woodblock", { owner: "merchant", helper: "painter", customer: "lady", expert: "carpenter", boss: "magistrate", kid: "child" }, { shop: "market_shop", office: "paper_room", street: "lantern_street", home: "family_room", cafe: "tea_house", open: "garden", show: "stage", board: "scroll_wall", trade: "workshop" });
export const folkArtStory = flatStory("folk-art", { owner: "innkeeper", helper: "weaver", customer: "dancer", expert: "carver", boss: "landlord", kid: "girl" }, SHARED_PLACES);
export const lightPaintingStory = flatStory("light-painting", { owner: "keeper", helper: "maker", customer: "wanderer", expert: "builder", boss: "elder", kid: "child" }, SHARED_PLACES);
export const paperCutoutStory = flatStory("paper-cutout", { owner: "shopkeeper", helper: "editor", customer: "neighbour", expert: "engineer", boss: "chairman", kid: "kid" }, SHARED_PLACES);

export { valleyStory, konbiniStory, officeHowTo, shopStory, streetHook };
export const SAMPLES = [
  { id: "konbini-story", title: "Konbini story", shotList: konbiniStory },
  { id: "office-how-to", title: "Office how-to", shotList: officeHowTo },
  { id: "street-hook", title: "Street hook", shotList: streetHook },
  { id: "shop-story", title: "Shop story (style-short)", shotList: shopStory },
  { id: "mid-century-story", title: "Listening story (mid-century)", shotList: midCenturyStory },
  { id: "impasto-story", title: "Listening story (impasto)", shotList: impastoStory },
  { id: "existential-story", title: "Listening story (existential)", shotList: existentialStory },
  { id: "rubber-hose-story", title: "Listening story (rubber hose)", shotList: rubberHoseStory },
  { id: "stick-figure-story", title: "Listening story (stick figure)", shotList: stickFigureStory },
  { id: "paper-pop-up-story", title: "Listening story (paper pop-up)", shotList: paperStory },
  { id: "paper-valley", title: "The valley (paper pop-up)", shotList: valleyStory },
  { id: "watercolor-story", title: "Listening story (watercolor)", shotList: watercolorStory },
  { id: "retro-anime-story", title: "Listening story (retro anime)", shotList: retroAnimeStory },
  { id: "woodblock-story", title: "Listening story (woodblock)", shotList: woodblockStory },
  { id: "folk-art-story", title: "Listening story (folk art)", shotList: folkArtStory },
  { id: "light-painting-story", title: "Listening story (light painting)", shotList: lightPaintingStory },
  { id: "paper-cutout-story", title: "Listening story (paper cutout)", shotList: paperCutoutStory },
] as const;
