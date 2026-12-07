import { IdeaForm } from "@/components/wizard/idea-form";
import { StepFrame } from "@/components/wizard/step-frame";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Idea · Lore Studio" };
export const dynamic = "force-dynamic";

export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { project } = await loadWizardPage((await params).id);

  return (
    <StepFrame title="What is the video about?" help="One or two sentences is plenty. Be as specific as you like: the story, the angle, who it is for.">
      <IdeaForm projectId={project.id} initialIdea={project.idea} />
    </StepFrame>
  );
}
