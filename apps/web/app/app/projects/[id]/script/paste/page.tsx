import { StepFrame } from "@/components/wizard/step-frame";
import { ScriptEditor } from "@/components/wizard/script-editor";
import { loadScriptEditorProps } from "@/lib/wizard/editor";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Your script · Lore Studio" };
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function PasteScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);
  return (
    <StepFrame title="Your script" help="Put your hook first, then the script. Add more hooks to test a few, or have us write one." width="max-w-3xl">
      <ScriptEditor {...loadScriptEditorProps(project, state)} mode="paste" />
    </StepFrame>
  );
}
