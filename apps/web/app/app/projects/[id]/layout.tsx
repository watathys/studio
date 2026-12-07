import Link from "next/link";
import { notFound } from "next/navigation";
import { Coins, X } from "lucide-react";
import { IdSchema } from "@lore/shared";
import { WizardSteps } from "@/components/wizard/wizard-steps";
import { getCreditBalance } from "@/lib/credits";
import { createClient } from "@/lib/supabase/server";

/**
 * Inside a project there is no side column: just the project, and an Exit button in the top left that goes back
 * home. The steps (idea, script, style, voice) show under the bar while a video is being set up.
 */
export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const parsed = IdSchema.safeParse(rawId);
  if (!parsed.success) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: project }, credits] = await Promise.all([
    supabase.from("projects").select("id, title").eq("id", parsed.data).maybeSingle(),
    user ? getCreditBalance(supabase, user.id) : Promise.resolve(0),
  ]);
  if (!project) notFound();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-6">
        <Link
          href="/app/projects"
          className="flex h-9 items-center gap-1.5 rounded-full border-2 border-foreground px-4 text-sm font-semibold transition-colors hover:bg-foreground hover:text-background"
        >
          <X className="size-4" aria-hidden />
          Exit
        </Link>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-bold text-muted-foreground">{project.title}</p>
        <div className="flex items-center gap-2 rounded-full border-2 border-foreground px-3 py-1 text-sm font-bold" title="Credit balance">
          <Coins className="size-4 text-brand" aria-hidden />
          <span>{credits.toLocaleString()}</span>
          <span className="sr-only">credits</span>
        </div>
      </header>
      <WizardSteps projectId={project.id} />
      <main className="flex-1 px-4 pb-32 pt-8 md:px-8">{children}</main>
    </div>
  );
}
