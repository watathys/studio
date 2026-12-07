import type { ReviewState } from "@/lib/review/data";

export type { ReviewState };

/** A pin being placed: where, and on which frame. Not saved until the user writes a note. */
export type PinDraft = { x: number; y: number; frame: number };

/** What /api/hit says is under a pin. */
export type HitInfo = { shot_id: string; object_id: string | null; object_name: string | null; object_kind: string | null };
