import { notFound, redirect } from "next/navigation";
import { getVoice, getVoiceInfo, recommendVoice, VOICES } from "@lore/ai";
import { IdSchema } from "@lore/shared";
import { getPublicEnv } from "@lore/shared/env";
import { VoicePicker, type VoiceOption } from "@/components/voice/voice-picker";
import { loadLatestScript, loadProject } from "@/lib/script/data";
import { resumeStep, loadWizardState } from "@/lib/wizard/state";
import { createClient } from "@/lib/supabase/server";
import { loadPlanState } from "@/lib/plan/data";
import { loadVoiceState } from "@/lib/voice/data";
import { LiveRefresh } from "@/components/live-refresh";
import { PlanSection } from "@/components/plan/plan-section";
import { RenderSection } from "@/components/render/render-section";
import { loadRenderState } from "@/lib/render/data";

export const metadata = { title: "Project · Lore Studio" };
export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const parsed = IdSchema.safeParse(rawId);
  if (!parsed.success) notFound();

  const supabase = await createClient();
  const project = await loadProject(supabase, parsed.data);
  if (!project) notFound();

  // A video that has not been started goes back to the step it was left on.
  const wizard = await loadWizardState(supabase, project);
  if (!wizard.started) redirect(`/app/projects/${project.id}/${resumeStep(project, wizard)}`);

  const [script, voiceState, planState, renderState, previews] = await Promise.all([
    loadLatestScript(supabase, project.id),
    loadVoiceState(supabase, project.id),
    loadPlanState(supabase, project.id),
    loadRenderState(supabase, project.id),
    // Sample clips for the play buttons. If ElevenLabs is unreachable the buttons are just disabled.
    getVoiceInfo(VOICES.map((v) => v.id)).catch(() => ({})),
  ]);

  const { pick, alternates } = recommendVoice({ format: project.format, styleSlug: project.styleSlug, idea: project.idea });
  const badges = new Map<string, string>([[pick.id, "Recommended"], ...alternates.map((v) => [v.id, "Alternate"] as const)]);
  const ordered = [pick, ...alternates, ...VOICES.filter((v) => v.id !== pick.id && !alternates.some((a) => a.id === v.id))];
  const voices: VoiceOption[] = ordered.map((v) => ({
    id: v.id,
    name: v.name,
    vibe: v.vibe,
    best_for: [...v.best_for],
    badge: badges.get(v.id) ?? null,
    previewUrl: (previews as Record<string, { preview_url: string | null }>)[v.id]?.preview_url ?? null,
  }));

  const approved = Boolean(script?.approvedAt);
  const job = voiceState.job;

  return (
    <div className="max-w-4xl">
      <LiveRefresh projectId={project.id} />
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {project.format} · {project.lengthS}s · {project.status}
      </p>
      <h1 className="mt-1 text-4xl font-black leading-none tracking-tight sm:text-5xl">{project.title}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{project.idea}</p>

      <div className="mt-10">
        <VoicePicker
          projectId={project.id}
          voices={voices}
          currentVoiceId={project.voiceId ?? pick.id}
          approved={approved}
          job={job ? { status: job.status, error: job.error } : null}
          takes={voiceState.takes.map((t) => ({
            part: t.part,
            url: t.url,
            durationS: t.durationS,
            voiceName: getVoice(t.voiceId)?.name ?? "Custom voice",
          }))}
        />
      </div>

      <div className="mt-12">
        <PlanSection
          projectId={project.id}
          job={planState.job ? { status: planState.job.status, error: planState.job.error } : null}
          versions={planState.versions.map((v) => ({ version: v.version, note: v.note }))}
          voiceReady={voiceState.job?.status === "succeeded"}
        />
      </div>

      <div className="mt-12">
        <RenderSection
          projectId={project.id}
          initialJobs={renderState.jobs}
          initialShots={renderState.shots}
          videos={renderState.videos}
          canPro={renderState.canPro}
          vapidPublicKey={getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY}
        />
      </div>
    </div>
  );
}
