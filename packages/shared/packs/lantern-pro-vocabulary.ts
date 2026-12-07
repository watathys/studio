import type { CatalogEntry } from "../schemas/stylepack";

/**
 * The parts of the lantern-pro vocabulary that are the same for every short,
 * read from the engine (reference/engine templates/lantern-pro: puppet.ts,
 * perform.ts, moves.ts, grade.ts). Sets, characters, props and crowds are
 * per-kit and are added when the renderer registers the pack.
 */

/** `Face` presets in puppet.ts (`EXPR`). Faces stay neutral unless the line gives a reason. */
export const LANTERN_PRO_FACES: CatalogEntry[] = [
  { id: "neutral", description: "Relaxed default face; the safe choice whenever the line gives no reason to emote." },
  { id: "deadpan", description: "Half-lidded flat stare, no smile; dry reactions to absurd facts." },
  { id: "smug", description: "Lopsided smirk, one brow up; pleased with themselves." },
  { id: "happy", description: "Soft open smile with a little blush; genuinely pleased." },
  { id: "joy", description: "Eyes closed in happy arcs, big open smile with teeth; delight." },
  { id: "excited", description: "Wide eyes, brows up, open smile; eager anticipation." },
  { id: "worried", description: "Brows pinched up in the middle, small frown; anxious." },
  { id: "sheepish", description: "Lopsided half-smile, blush, eyes dipping; embarrassed." },
  { id: "sad", description: "Heavy lids, brows pinched up, deep frown; sorrow." },
  { id: "angry", description: "Brows down and in, narrowed eyes, frown; only when the line gives a cause." },
  { id: "surprised", description: "Wide eyes, high brows, small round mouth; a sudden event just landed." },
  { id: "shocked", description: "Pinpoint pupils, brows at the top, jaw dropped; a big event just landed." },
  { id: "skeptical", description: "One brow up, one down, flat mouth; doubting what they hear." },
  { id: "thinking", description: "One brow raised, small pursed mouth, eyes drifting; working something out." },
  { id: "sly", description: "Low lids angled up, crooked grin; scheming or in on the joke." },
  { id: "proud", description: "Lifted chin, calm smile, slight blush; pleased with an achievement." },
  { id: "amused", description: "Squinting smile with one brow higher; quietly entertained." },
  { id: "laugh", description: "Eyes shut in arcs, wide open mouth with teeth, strong blush; full laugh." },
];

/** `GestName` in perform.ts: the arm poses a puppet can hold. Puppets are standing, front-facing cards. */
export const LANTERN_PRO_POSES: CatalogEntry[] = [
  { id: "rest", description: "Arms hang relaxed at the sides; the default listening stance." },
  { id: "open", description: "Open mitten hand out to the side, as if explaining." },
  { id: "point", description: "One arm extended with a pointing hand toward something." },
  { id: "raise", description: "One arm raised up beside the head; calling, waving a question, or cheering." },
  { id: "shrug", description: "Both shoulders up, hands open; no idea." },
  { id: "chin", description: "Hand to the chin; thinking." },
  { id: "chest", description: "Hand on the chest; sincerity or pride." },
  { id: "hips", description: "Hands on the hips; confident or impatient." },
  { id: "wave", description: "Hand up waving a greeting." },
  { id: "present", description: "Arm out at chest height presenting an object or person; best pose for holding a box or card." },
  { id: "fists", description: "Both fists clenched at the front; effort or determination." },
  { id: "cross", description: "Arms crossed over the chest; unimpressed or waiting." },
];

/** Camera moves from moves.ts and the kits' ORB / TRK / CRN helpers. Every shot gets its own move, kept gentle. */
export const LANTERN_PRO_CAMERA_MOVES: CatalogEntry[] = [
  { id: "push", description: "Slow push-in toward the subject; use sparingly, never twice in a row." },
  { id: "punch_in", description: "Quick ease-out push that lands on a word; only on an impact or reveal." },
  { id: "pull_out", description: "Pull back and up to reveal the place or the crowd around the subject." },
  { id: "crane_down", description: "Crane down from above onto the subject; good for establishing a place." },
  { id: "crane_up", description: "Crane up and away from the subject; good for showing scale or how much." },
  { id: "tilt_reveal", description: "Look point slides from high to the subject; reveals something tall like a tower of cash." },
  { id: "orbit", description: "Gentle arc around the subject, a few tens of degrees; shows depth in a place." },
  { id: "track", description: "Side track alongside the action; the frame slides laterally past the set." },
  { id: "swoop", description: "Arc plus push with a small roll that settles; one dramatic moment per short at most." },
];

/** Grades in grade.ts. Every place needs warm, motivated light; there is no flat noon. */
export const LANTERN_PRO_LIGHTS: CatalogEntry[] = [
  { id: "day", description: "Soft daylight grade with shade and contrast; never flat noon." },
  { id: "golden", description: "Low golden-hour sun, long warm light; outdoor places and warm interiors." },
  { id: "dusk", description: "Blue-hour sky with warm practical lights glowing: lamps, shop fronts, neon." },
  { id: "night", description: "Dark night lit by warm practicals: lamps, neon, windows; dense and moody." },
];
