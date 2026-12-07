import Link from "next/link";
import { ArrowLeft, ArrowRight, ClipboardPaste, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { StepFrame } from "@/components/wizard/step-frame";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Script · Lore Studio" };
export const dynamic = "force-dynamic";

const card =
  "flex h-full min-h-40 flex-col justify-end gap-3 rounded-lg border-2 border-input bg-card p-6 transition-colors hover:border-foreground focus-visible:border-foreground";

export default async function ScriptChoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);
  const base = `/app/projects/${project.id}`;

  return (
    <StepFrame
      title="Do you have a script?"
      footer={
        <Button asChild variant="ghost">
          <Link href={`${base}/idea`}>
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="relative">
          <Link href={`${base}/script/write`} className={card}>
            <Sparkles className="size-8 text-brand" aria-hidden />
            <span className="text-2xl font-black leading-tight">Make a script for me</span>
          </Link>
          <InfoTip className="absolute right-4 top-4" align="end" label="About making a script for you">
            We write the script and three hooks from your idea. Or give us a rough script and we polish it. You can edit every word afterwards.
          </InfoTip>
        </div>
        <div className="relative">
          <Link href={`${base}/script/paste`} className={card}>
            <ClipboardPaste className="size-8 text-brand" aria-hidden />
            <span className="text-2xl font-black leading-tight">I already have a script</span>
          </Link>
          <InfoTip className="absolute right-4 top-4" align="end" label="About pasting your own script">
            Paste in your hook and your script. Add more hooks if you like, or have us write one.
          </InfoTip>
        </div>
      </div>

      {state.hasScript && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-dashed border-input px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            You already have a script for this video.
            <InfoTip side="top" align="start" label="About your existing script">
              Writing or pasting a new one replaces it.
            </InfoTip>
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/script/edit`}>
              Keep editing it <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      )}
    </StepFrame>
  );
}
