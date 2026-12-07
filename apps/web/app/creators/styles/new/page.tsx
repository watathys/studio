import { NewStyleForm } from "@/components/creators/new-style-form";
import { requireCreatorWithTerms } from "@/lib/creators/session";

export const metadata = { title: "New style · Lore Studio Creators" };

export default async function NewStylePage() {
  await requireCreatorWithTerms("/creators/styles/new");
  return (
    <div className="max-w-xl">
      <h1 className="text-4xl font-black leading-none tracking-tight">New style</h1>
      <p className="mt-3 mb-8 text-muted-foreground">
        Start with a name. You will upload the pack on the next page.
      </p>
      <NewStyleForm />
    </div>
  );
}
