import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type RepoChoice = { fullName: string; description: string | null; isPrivate: boolean };

const connectHref = (repo: string | null) => (repo ? `/api/github/connect?repo=${encodeURIComponent(repo)}` : "/api/github/connect");

/** Before GitHub is connected there is one thing to do, so this is all the page shows. */
export function ConnectGithub({ wantedRepo, isReady }: { wantedRepo: string | null; isReady: boolean }) {
  if (!isReady) return <p className="text-[15px] text-ink">GitHub is not set up on this server yet. Use your website for now.</p>;
  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-relaxed text-ink">
        {wantedRepo ? (
          <>
            Let us read <span className="font-mono font-semibold">{wantedRepo}</span>.
          </>
        ) : (
          "Pick the repo you want us to read."
        )}{" "}
        We can only read it, never change it, and we skip files that look like keys or passwords.
      </p>
      <Button asChild size="lg" className="w-full">
        <a href={connectHref(wantedRepo)}>Connect GitHub</a>
      </Button>
    </div>
  );
}

type PickerProps = { repos: RepoChoice[]; wantedRepo: string | null; onPick: (repo: string) => void };

export function RepoPicker({ repos, wantedRepo, onPick }: PickerProps) {
  const found = repos.find((r) => r.fullName.toLowerCase() === wantedRepo?.toLowerCase());
  return (
    <div className="space-y-2">
      <Label htmlFor="repo">GitHub repo</Label>
      <select
        id="repo"
        name="repo"
        required
        defaultValue={found?.fullName ?? ""}
        onChange={(e) => onPick(e.target.value)}
        className="h-12 w-full rounded-[10px] border border-border-strong bg-canvas-card px-3 text-base text-ink shadow-subtle focus-visible:border-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/20"
      >
        <option value="">Pick one…</option>
        {repos.map((r) => (
          <option key={r.fullName} value={r.fullName}>
            {r.fullName}
            {r.isPrivate ? " (private)" : ""}
          </option>
        ))}
      </select>
      <p className="text-sm text-ink-secondary">
        {wantedRepo && !found ? `We cannot see ${wantedRepo} yet. ` : "Not in the list? "}
        <Link href={connectHref(wantedRepo)} prefetch={false} className="font-medium text-accent hover:underline">
          Give us access to it
        </Link>
      </p>
    </div>
  );
}
