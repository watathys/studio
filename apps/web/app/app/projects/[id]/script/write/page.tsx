import { ScriptWriter } from "@/components/wizard/script-writer";
import { StepFrame } from "@/components/wizard/step-frame";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Write the script · Lore Studio" };
export const dynamic = "force-dynamic";
// Writing can take a while: the facts are researched, then the script and the hooks are written.
export const maxDuration = 300;

export default async function WriteScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);

  return (
    <StepFrame title="How much of the script do you have?">
      <ScriptWriter projectId={project.id} replacesScript={state.hasScript} />
    </StepFrame>
  );
}
