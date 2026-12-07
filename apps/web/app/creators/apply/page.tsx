import { redirect } from "next/navigation";
import { ApplyForm } from "@/components/creators/apply-form";
import { loadCreator, requireUser } from "@/lib/creators/session";

export const metadata = { title: "Apply · Lore Studio Creators" };

export default async function ApplyPage() {
  const { supabase, user } = await requireUser("/creators/apply");
  if (await loadCreator(supabase, user.id)) redirect("/creators");

  return (
    <div className="max-w-xl">
      <h1 className="text-4xl font-black leading-none tracking-tight">Apply as a creator</h1>
      <p className="mt-3 mb-8 text-muted-foreground">
        Tell us who you are and what you want to make. We read every application.
      </p>
      <ApplyForm suggestedName={String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "")} />
    </div>
  );
}
