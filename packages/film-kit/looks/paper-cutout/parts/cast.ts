// Who can be in a picture. Every one of them has a colour of their own, so two people never look alike.
import type { FigureSpec } from './figure';

const PALE = '#eec3a0', WARM = '#dba57c', TAN = '#b57c52', DEEP = '#7d5138', COAL = '#29221f', UMBER = '#5a3b29', COPPER = '#a4552e', SILVER = '#ded8cc', WHITE = '#f6f1e6', CREAM = '#e9dfc8', ORANGE = '#f0692a', MUSTARD = '#dba437', BLUE = '#4d86bd', NAVY = '#2c3e58', SLATE = '#4a4c52', OLIVE = '#7c8052', BRICK = '#b2432f', TEAL = '#3f7f7b';
/** height: 1 is a grown-up */
export type Who = FigureSpec & { height?: number };
export const CAST = {
  editor: { height: 1.03, skin: WARM, hair: COAL, hairStyle: 'side', outfit: 'shirt', top: WHITE, under: CREAM, legs: SLATE, tie: ORANGE },
  reporter: { height: 0.98, skin: PALE, hair: COPPER, hairStyle: 'bob', outfit: 'suit', top: MUSTARD, under: WHITE, legs: UMBER },
  shopkeeper: { height: 0.98, skin: PALE, hair: UMBER, hairStyle: 'side', outfit: 'shirt', top: BLUE, under: WHITE, legs: SLATE, apron: CREAM, moustache: true, width: 1.2, headW: 1.12 },
  neighbour: { height: 0.95, skin: TAN, hair: COAL, hairStyle: 'bun', outfit: 'dress', top: ORANGE, under: CREAM, legs: TAN, shoes: NAVY },
  engineer: { height: 1.03, skin: DEEP, hair: COAL, hairStyle: 'short', hat: 'hardhat', hatColor: MUSTARD, outfit: 'vest', top: BRICK, under: CREAM, legs: NAVY, beard: true, width: 1.12 },
  chairman: { height: 1.04, skin: PALE, hair: SILVER, hairStyle: 'bald', outfit: 'suit', top: NAVY, under: WHITE, legs: NAVY, tie: MUSTARD, moustache: true, width: 1.25, headW: 1.14 },
  scientist: { height: 0.99, skin: DEEP, hair: COAL, hairStyle: 'curly', outfit: 'coat', top: WHITE, under: TEAL, legs: SLATE, glasses: true },
  clerk: { height: 1.05, skin: TAN, hair: UMBER, hairStyle: 'short', outfit: 'suit', top: '#8b8f92', under: WHITE, legs: SLATE, tie: BRICK, glasses: true, width: 0.9, headW: 0.92 },
  cook: { height: 1, skin: WARM, hair: COAL, hairStyle: 'short', hat: 'chef', outfit: 'coat', top: WHITE, under: CREAM, legs: SLATE, scarf: ORANGE, width: 1.08 },
  student: { height: 0.93, skin: WARM, hair: UMBER, hairStyle: 'pony', outfit: 'tee', top: OLIVE, under: CREAM, legs: BLUE, width: 0.92 },
  grandmother: { height: 0.86, skin: PALE, hair: SILVER, hairStyle: 'bun', outfit: 'dress', top: TEAL, under: WHITE, legs: PALE, glasses: true, width: 1.1 },
  kid: { height: 0.68, skin: TAN, hair: COAL, hairStyle: 'short', hat: 'cap', hatColor: BRICK, outfit: 'tee', top: MUSTARD, under: CREAM, legs: BLUE, width: 1.05, headW: 1.22, headH: 1.12 },
} as const satisfies Readonly<Record<string, Who>>;
export type CastId = keyof typeof CAST;
