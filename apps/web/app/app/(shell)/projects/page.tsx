import Link from "next/link";
import { DeleteProjectButton } from "@/components/projects/delete-project-button";
import { NewProjectButton } from "@/components/projects/new-project-button";
import { listProjects } from "@/lib/projects/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Projects · Lore Studio" };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  scripting: "Draft",
  voicing: "Making the voice",
  planning: "Planning the shots",
  rendering: "Rendering",
  qa: "Checking",
  ready: "Ready",
  posted: "Posted",
  failed: "Needs attention",
};

export default async function ProjectsPage() {
  const projects = await listProjects(await createClient());

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black leading-none tracking-tight sm:text-5xl">Projects</h1>
        </div>
        <NewProjectButton />
      </div>

      {projects.length === 0 ? (
        <div className="mt-8 rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
          <p className="font-semibold text-foreground">No projects yet.</p>
          <p className="mt-1">Press New project to start.</p>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {projects.map((p) => (
            <li key={p.id} className="relative">
              <Link href={`/app/projects/${p.id}`} className="block rounded-lg border-2 border-input bg-card p-5 pr-16 transition-colors hover:border-foreground">
                <span className="text-xl font-black">{p.title}</span>
                <span className="mt-1 block text-sm uppercase tracking-wide text-muted-foreground">
                  {p.format} · {p.lengthS}s · {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </Link>
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <DeleteProjectButton id={p.id} title={p.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
