import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/creators/form-bits";
import { SubmissionBadge } from "@/components/creators/status-badge";
import { loadMyStyles } from "@/lib/creators/data";
import { requireCreatorWithTerms } from "@/lib/creators/session";

export const metadata = { title: "My styles · Lore Studio Creators" };

export default async function StylesPage() {
  const { supabase, user } = await requireCreatorWithTerms("/creators/styles");
  const styles = await loadMyStyles(supabase, user.id);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-black leading-none tracking-tight">My styles</h1>
        <Button asChild>
          <Link href="/creators/styles/new">New style</Link>
        </Button>
      </div>

      {styles.length ? (
        <ul className="mt-8 space-y-3">
          {styles.map((s) => (
            <li key={s.id}>
              <Link href={`/creators/styles/${s.id}`} className="block">
                <Card className="transition-colors hover:bg-secondary">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-lg font-black">{s.name}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-muted-foreground">
                        {s.status === "live" ? "Live" : "Not live yet"}
                      </span>
                      {s.latest ? <SubmissionBadge status={s.latest} /> : null}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {s.kind.toUpperCase()} · /styles/{s.slug}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
          No styles yet. Create one, then upload your pack.
        </p>
      )}
    </>
  );
}
