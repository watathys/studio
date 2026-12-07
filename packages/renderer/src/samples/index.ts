import { konbiniStory } from "./konbini";
import { officeHowTo } from "./office";
import { streetHook } from "./street";

export { konbiniStory, officeHowTo, streetHook };
export const SAMPLES = [
  { id: "konbini-story", title: "Konbini story", shotList: konbiniStory },
  { id: "office-how-to", title: "Office how-to", shotList: officeHowTo },
  { id: "street-hook", title: "Street hook", shotList: streetHook },
] as const;
