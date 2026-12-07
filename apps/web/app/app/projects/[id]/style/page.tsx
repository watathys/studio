import { redirect } from "next/navigation";
import { StepFrame } from "@/components/wizard/step-frame";
import { StylePicker } from "@/components/wizard/style-picker";
import { listStyleCards } from "@/lib/projects/data";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Style · Lore Studio" };
export const dynamic = "force-dynamic";

export default async function StylePage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);
  if (!state.hasScript) redirect(`/app/projects/${project.id}/script`);
  const styles = await listStyleCards();

  return (
    <StepFrame title="Pick a style" help="This is how your video will look. Click a style to preview it." width="max-w-4xl">
      <StylePicker projectId={project.id} styles={styles} selectedVersionId={project.styleVersionId} />
    </StepFrame>
  );
}
