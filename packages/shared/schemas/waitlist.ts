import { z } from "zod";

/** Instagram usernames: letters, digits, dots, underscores, max 30. */
const instagramHandle = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, ""))
  .pipe(
    z
      .string()
      .regex(/^[A-Za-z0-9._]{1,30}$/, "Use letters, numbers, dots and underscores only")
      .or(z.literal("")),
  );

export const WaitlistEntrySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")).pipe(z.string().max(254)),
  idea: z
    .string()
    .trim()
    .min(3, "Tell us a little more")
    .max(1000, "Keep it under 1000 characters"),
  instagramHandle,
});

export type WaitlistEntry = z.infer<typeof WaitlistEntrySchema>;

/** A row of the `waitlist` table (server-side only; no client access). */
export const WaitlistRowSchema = z.object({
  id: z.guid(),
  email: z.string(),
  idea: z.string(),
  instagram_handle: z.string().nullable(),
  created_at: z.string(),
});
