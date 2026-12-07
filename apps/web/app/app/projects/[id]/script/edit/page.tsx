import { redirect } from "next/navigation";
import { StepFrame } from "@/components/wizard/step-frame";
import { ScriptEditor } from "@/components/wizard/script-editor";
import { loadScriptEditorProps } from "@/lib/wizard/editor";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Edit the script · Lore Studio" };
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function EditScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);
  if (!state.hasScript) redirect(`/app/projects/${project.id}/script`);
  return (
    <StepFrame title="Your script" help="Change anything you like. The hooks are the first few seconds; the script plays after whichever hook is picked." width="max-w-3xl">
      <ScriptEditor {...loadScriptEditorProps(project, state)} mode="review" />
    </StepFrame>
  );
}
