import Link from "next/link";
import { notFound } from "next/navigation";
import { HOOK_LETTERS, HookLetterSchema, IdSchema, type HookLetter } from "@lore/shared";
import { ReviewWorkspace } from "@/components/review/review-workspace";
import { Button } from "@/components/ui/button";
import { loadReviewState } from "@/lib/review/data";
import { loadProject } from "@/lib/script/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Review · Lore Studio" };

type Search = { v?: string; hook?: string };

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const parsed = IdSchema.safeParse(rawId);
  if (!parsed.success) notFound();

  const supabase = await createClient();
  const project = await loadProject(supabase, parsed.data);
  if (!project) notFound();

  const wanted = Number(query.v);
  const state = await loadReviewState(supabase, project.id, Number.isInteger(wanted) && wanted > 0 ? wanted : null);
  const back = (
    <Link href={`/app/projects/${project.id}`} className="text-sm font-semibold text-muted-foreground hover:text-foreground">
      ← {project.title}
    </Link>
  );

  if (!state || state.hooks.length === 0) {
    return (
      <div className="max-w-2xl">
        {back}
        <h1 className="mt-2 text-4xl font-black leading-none tracking-tight">Review</h1>
        <div className="mt-8 rounded-lg border-2 border-dashed border-input p-8">
          <p className="mb-4 text-muted-foreground">There is no draft video to review yet. It appears here when the render finishes.</p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/app/projects/${project.id}`}>Back to the project</Link>
          </Button>
        </div>
      </div>
    );
  }

  const asked = HookLetterSchema.safeParse(query.hook);
  const available = state.hooks.map((h) => h.hook);
  const initialHook: HookLetter = asked.success && available.includes(asked.data) ? asked.data : (HOOK_LETTERS.find((h) => available.includes(h)) ?? "A");

  const { data: profile } = await supabase.from("profiles").select("plan").maybeSingle();
  const canPro = profile?.plan === "pro" || profile?.plan === "agency";

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        {back}
        <h1 className="text-2xl font-black leading-none tracking-tight sm:text-3xl">Review</h1>
      </div>
      <ReviewWorkspace key={state.version} projectId={project.id} state={state} initialHook={initialHook} canPro={canPro} />
    </div>
  );
}
