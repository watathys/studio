import { notFound } from "next/navigation";
import { VOICES } from "@lore/ai";
import { MAX_POSTS_PER_WEEK } from "@lore/shared";
import { getPublishEnv } from "@lore/shared/env";
import { PageHeader } from "@/components/app/page-header";
import { AccountPanel } from "@/components/brands/account-panel";
import { SettingsForm } from "@/components/brands/settings-form";
import { loadBrandFor } from "@/lib/brands/context";
import { loadAccount, loadStyleChoices } from "@/lib/brands/data";
import { getUser, isAdmin } from "@/lib/creators/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Settings · Lore Studio" };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  const brand = await loadBrandFor(supabase, id);
  if (!brand || !user) notFound();

  const [styles, account, admin] = await Promise.all([loadStyleChoices(supabase), loadAccount(supabase, brand.social_account_id), isAdmin(user.id)]);

  // The brand stores a style version; the form picks a style.
  let styleId: string | null = null;
  if (brand.style_version_id) {
    const { data } = await createAdminClient().from("style_versions").select("style_id").eq("id", brand.style_version_id).maybeSingle();
    styleId = data?.style_id ?? null;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Style, voice, schedule and where the videos post." />
      <SettingsForm
        key={brand.updated_at}
        brandId={brand.id}
        initial={{
          name: brand.name,
          style_id: styleId,
          voice_id: brand.voice_id,
          posts_per_week: brand.posts_per_week,
          post_time: brand.post_time,
          timezone: brand.timezone,
          auto_post: brand.auto_post,
          post_trial: brand.post_trial,
          hold_flagged: brand.hold_flagged,
        }}
        styles={styles}
        voices={VOICES.map((v) => ({ id: v.id, name: v.name, vibe: v.vibe }))}
        maxPerWeek={MAX_POSTS_PER_WEEK}
        hasAccount={Boolean(brand.social_account_id)}
      />
      <AccountPanel brandId={brand.id} account={account} adapter={getPublishEnv().PUBLISH_ADAPTER} isAdmin={admin} />
    </div>
  );
}
