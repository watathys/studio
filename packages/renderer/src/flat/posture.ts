// How somebody sits at a desk or lies in bed: the shared acting, with idle hands on the desk and sleeping eyes. Pure data.
import type { Actor } from "./act";
import { clamp, lerp } from "./geom";
import { REST, type ArmPose } from "./rig";

const ON_DESK: Pick<ArmPose, "el" | "hand"> = { el: [58, 104], hand: [46, -246] }; // elbows out, hands in front of them
const FAR = 130; // how far a hand is from hanging before it is busy with something
const LOOK_DOWN = 7;
const WAKEFUL = new Set(["worried", "thinking", "sad", "surprised", "shocked", "skeptical", "angry"]);

const TURNED = 0.55; // radians: a face on a pillow, turned a little our way

export const sleeps = (face: string): boolean => !WAKEFUL.has(face);

/** How much this arm is just hanging there, 0..1. */
const idle = (a: ArmPose): number => 1 - clamp(Math.hypot(a.hand[0] - REST.hand[0], a.hand[1] - REST.hand[1]) / FAR);
const onto = (a: ArmPose, k: number): ArmPose => ({
  ...a, el: [lerp(a.el[0], ON_DESK.el[0], k), lerp(a.el[1], ON_DESK.el[1], k)], hand: [lerp(a.hand[0], ON_DESK.hand[0], k), lerp(a.hand[1], ON_DESK.hand[1], k)], over: a.over || k > 0.3,
});

/** At a desk: hands that have nothing to do rest on it, and somebody with nothing to say reads what lies there. */
export function seated(a: Actor): Actor {
  const [main, off] = [idle(a.g.main), idle(a.g.off)];
  const [lx, ly] = a.g.face.look ?? [0, 0];
  return { ...a, g: { ...a.g, main: onto(a.g.main, main), off: onto(a.g.off, off), head: { ...a.g.head, dy: a.g.head.dy + 6 * main }, face: { ...a.g.face, look: [lx, ly + LOOK_DOWN * main] } } };
}

/** How far somebody in bed is turned on their side, degrees: not quite flat, since the pillow lifts the head. */
export const LIE = -84;

/** In bed, for the styles that draw closed eyes as a blink. */
export const asleepShut = (a: Actor, face: string): Actor => { const x = asleep(a, face); return sleeps(face) ? { ...x, g: { ...x.g, blink: true } } : x; };

/** In bed: hardly a movement, and eyes shut unless something keeps them awake. */
export const asleep = (a: Actor, face: string): Actor => ({ ...a, dx: 0, dy: 0, g: { ...a.g, lean: 0, crouch: 0, head: { a: TURNED, dx: 0, dy: 0 }, feet: [[0, 0], [0, 0]], ...(sleeps(face) ? { blink: false, face: { ...a.g.face, eyes: "squint", brow: [0, 0], tilt: 0, mouth: "smile" } } : {}) } });
