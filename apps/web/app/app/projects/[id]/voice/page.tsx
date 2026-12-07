import { redirect } from "next/navigation";
import { recommendVoice } from "@lore/ai";
import { StepFrame } from "@/components/wizard/step-frame";
import { VoiceStep } from "@/components/wizard/voice-step";
import { createClient } from "@/lib/supabase/server";
import { listSavedVoices } from "@/lib/voices/saved";
import { loadWizardPage } from "@/lib/wizard/guard";

export const metadata = { title: "Voice · Lore Studio" };
export const dynamic = "force-dynamic";
// Generating adds the voice to the account if it is new, then starts the voice step.
export const maxDuration = 60;

export default async function VoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { project, state } = await loadWizardPage((await params).id);
  if (!state.hasScript) redirect(`/app/projects/${project.id}/script`);
  if (!state.hasStyle) redirect(`/app/projects/${project.id}/style`);

  const savedIds = (await listSavedVoices(await createClient())).map((v) => v.id);
  const { pick, alternates } = recommendVoice({ format: project.format, styleSlug: project.styleSlug, idea: project.idea });

  return (
    <StepFrame title="Pick a voice" help="Press play to hear a voice. Search or filter the whole ElevenLabs library, then pick one. Save the ones you like to find them under Your voices." width="max-w-4xl">
      <VoiceStep
        projectId={project.id}
        currentVoiceId={project.voiceId}
        recommendedIds={[pick.id, ...alternates.map((v) => v.id)]}
        initialSavedIds={savedIds}
      />
    </StepFrame>
  );
}
