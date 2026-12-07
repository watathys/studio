"use server";

import { WaitlistEntrySchema } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

type Field = "email" | "idea" | "instagramHandle";

export type WaitlistState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<Field, string>>;
  values?: Record<Field, string>;
};

const text = (formData: FormData, name: string) => {
  const v = formData.get(name);
  return typeof v === "string" ? v : "";
};

export async function joinWaitlist(_prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  // Honeypot: real users never see or fill this field. Pretend it worked.
  if (text(formData, "company")) return { status: "success" };

  const values = {
    email: text(formData, "email"),
    idea: text(formData, "idea"),
    instagramHandle: text(formData, "instagramHandle"),
  };

  const parsed = WaitlistEntrySchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: WaitlistState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as Field | undefined;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { status: "error", fieldErrors, values };
  }

  const { email, idea, instagramHandle } = parsed.data;
  const { error } = await createAdminClient()
    .from("waitlist")
    .insert({ email, idea, instagram_handle: instagramHandle || null });

  // 23505 = unique violation: already on the list. Same success message, so
  // the form doesn't reveal who is signed up.
  if (error && error.code !== "23505") {
    console.error("[waitlist] insert failed:", error.code, error.message);
    return { status: "error", message: "Something went wrong. Please try again.", values };
  }

  return { status: "success" };
}
