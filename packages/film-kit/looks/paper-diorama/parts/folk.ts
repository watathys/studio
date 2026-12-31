// What a paper person looks like. Every colour is a hex.
type Color = `#${string}`;
export type HairStyle = "short" | "side" | "curly" | "long" | "bob" | "pony" | "bun" | "quiff" | "bald";
export type Hat = "hardhat" | "cap" | "beanie" | "fedora" | "chef" | "headband";
export type Outfit = "coat" | "suit" | "vest" | "shirt" | "tee" | "dress";
export interface FigureSpec {
  skin: Color; hair: Color; hairStyle: HairStyle; hat?: Hat; hatColor?: Color;
  outfit: Outfit; top: Color;
  /** what shows under a coat, the sleeves under a vest, the belt of a dress */
  under?: Color;
  legs: Color; shoes?: Color; apron?: Color; tie?: Color; scarf?: Color; glasses?: boolean; moustache?: boolean; beard?: boolean;
  /** 1 = average */
  width?: number; headW?: number; headH?: number;
}
