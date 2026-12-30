import Link from "next/link";
import { recommendVoice, VOICES } from "@lore/ai";
import { FORMAT_OF_KIND, type Brand } from "@lore/shared";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import type { ScriptChoices } from "@/components/brands/script-card";
import { ScriptList } from "@/components/brands/script-list";
import type { VoiceChoice } from "@/components/brands/video-look";
import { Button } from "@/components/ui/button";
import { brandPage } from "@/lib/brands/context";
import { loadJobs, loadStyleChoices } from "@/lib/brands/data";
import { loadScripts, type ScriptEntry } from "@/lib/brands/scripts";
import { loadTeamWork } from "@/lib/brands/team-work";
import { createAdminClient } from "@/lib/supabase/admin";
import { listSavedVoices } from "@/lib/voices/saved";

export const metadata = { title: "Video generation · Lore Studio" };
/** "Generate video" checks the facts first, which opens pages and reads them. */
export const maxDuration = 180;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ video?: string }> };

const voiceName = (id: string): string => VOICES.find((v) => v.id === id)?.name ?? "the voice in your settings";

/** The gallery style of the last video they generated, to start the next one with. */
async function lastStyleIdOf(brand: Brand): Promise<string | null> {
  if (!brand.style_version_id) return null;
  const { data } = await createAdminClient().from("style_versions").select("style_id").eq("id", brand.style_version_id).maybeSingle();
  return data?.style_id ?? null;
}

/**
 * The voice each video gets when the founder does not choose one: the brand's own voice if Settings has one, otherwise
 * the recommendation for that kind of video in that style (it changes when the style does).
 */
function fallbackVoices(brand: Brand, entries: readonly ScriptEntry[], styles: readonly { id: string; slug: string }[]) {
  if (brand.voice_id) {
    const voice = { id: brand.voice_id, name: voiceName(brand.voice_id) };
    return { label: "Your brand's voice:", byItem: {} as Record<string, Record<string, VoiceChoice>>, fallback: voice };
  }
  const pick = (entry: ScriptEntry, slug: string): VoiceChoice => {
    const v = recommendVoice({ format: FORMAT_OF_KIND[entry.item.kind], styleSlug: slug, idea: entry.item.idea }).pick;
    return { id: v.id, name: v.name };
  };
  const byItem = Object.fromEntries(entries.map((e) => [e.item.id, Object.fromEntries(styles.map((s) => [s.id, pick(e, s.slug)]))]));
  const first = VOICES[0]!;
  return { label: "Recommended:", byItem, fallback: { id: first.id, name: first.name } };
}

/** Approved ideas: read and change each script, then generate its video. */
export default async function GeneratePage({ params, searchParams }: Props) {
  const [{ supabase, brandId, brand: loading }, query] = await Promise.all([brandPage(params), searchParams]);
  const [brand, entries, team, styles, saved, styleId] = await Promise.all([
    loading,
    loadScripts(supabase, brandId, loadJobs(supabase, brandId)),
    loadTeamWork(supabase, brandId),
    loadStyleChoices(supabase),
    listSavedVoices(supabase).catch(() => []),
    loading.then(lastStyleIdOf),
  ]);
  const voices = fallbackVoices(brand, entries.filter((e) => e.state === "ready"), styles);
  const choices: ScriptChoices = { styles, lastStyleId: styleId, fallbackVoice: voices.fallback, fallbackLabel: voices.label, savedVoiceIds: saved.map((v) => v.id) };

  return (
    <>
      <PageHeader title="Video generation" description="Read each script, or what an ad should cover, and change what you like. Then generate the video. It shows up in Review when it is made, usually within the hour." />
      <ScriptList
        brandId={brand.id}
        entries={entries}
        initialId={query.video ?? null}
        team={team}
        choices={choices}
        fallbackVoices={voices.byItem}
        empty={
          <EmptyState
            title="No scripts here yet"
            action={
              <Button asChild>
                <Link href={`/app/brands/${brand.id}/ideas`}>Open Video ideas</Link>
              </Button>
            }
          >
            Approve a video idea and its first script is written here. That takes about a minute.
          </EmptyState>
        }
      />
    </>
  );
}
