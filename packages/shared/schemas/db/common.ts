import { z } from "zod";

export const Id = z.guid();
/** ISO timestamp string as returned by PostgREST. */
export const Timestamp = z.string();
/** `YYYY-MM-DD` */
export const DateOnly = z.string();
export const Count = z.number().int().nonnegative();

export const HookLetterSchema = z.enum(["A", "B", "C", "D", "E"]);
export type HookLetter = z.infer<typeof HookLetterSchema>;

/** A JSON value stored in a NOT NULL jsonb column (SQL NULL is not allowed; use `.nullable()` where the column is nullable). */
export const JsonValue = z.json().refine((v) => v !== null, "must not be null");
