import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { VOICES } from "@lore/ai";
import { PLATFORM_LABELS } from "@lore/shared";
import { getPublishEnv } from "@lore/shared/env";
import { PageHeader } from "@/components/app/page-header";
import { AccountsPanel } from "@/components/brands/accounts-panel";
import { DemoLoginPanel } from "@/components/brands/demo-login-panel";
import { SettingsForm } from "@/components/brands/settings-form";
import { brandPage } from "@/lib/brands/context";
import { loadLogin } from "@/lib/brands/logins";
import { canReadAgain } from "@/lib/brands/reading";
import { loadAccounts } from "@/lib/social/accounts";
import { CONNECT_ERRORS, parsePlatform } from "@/lib/social/connect";

export const metadata = { title: "Settings · Lore Studio" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ connect?: string }> };

/** What came of a sign-in on a platform, from the address it sent the founder back to. */
function connectMessage(result: string | undefined): React.ComponentProps<typeof AccountsPanel>["message"] {
  if (!result) return null;
  const platform = parsePlatform(result);
  if (platform) return { tone: "good", text: `${PLATFORM_LABELS[platform]} is connected.` };
  const text = Object.entries(CONNECT_ERRORS).find(([code]) => code === result)?.[1];
  return text ? { tone: "bad", text } : null;
}

export default async function SettingsPage({ params, searchParams }: Props) {
  const [{ supabase, brandId, brand: loading }, query] = await Promise.all([brandPage(params), searchParams]);
  const [brand, accounts, login, isUnseen] = await Promise.all([loading, loadAccounts(supabase, brandId), loading.then((b) => loadLogin(b.id)), canReadAgain(supabase, brandId)]);

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your videos’ voice, the usual posting time, a demo login so we can see your product, and the accounts videos go to." />
      <SettingsForm
        key={brand.updated_at}
        brandId={brand.id}
        initial={{
          name: brand.name,
          voice_id: brand.voice_id,
          post_time: brand.post_time,
          timezone: brand.timezone,
          post_trial: brand.post_trial,
        }}
        voices={VOICES.map((v) => ({ id: v.id, name: v.name, vibe: v.vibe }))}
      />
      <DemoLoginPanel key={login?.updated_at ?? "none"} brandId={brand.id} login={login ? { url: login.login_url, status: login.status } : null} canReadAgain={isUnseen} />
      <AccountsPanel brandId={brand.id} accounts={accounts} isDryRun={getPublishEnv().PUBLISH_ADAPTER === "dry-run"} message={connectMessage(query.connect)} />
      <AssetsLink href={`/app/brands/${brand.id}/assets`} />
    </div>
  );
}

/** The assets have a page of their own; this is the way to it. */
function AssetsLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle transition-[border-color,transform] duration-150 hover:border-border-strong motion-safe:active:scale-[0.99] sm:p-6"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">Brand assets</span>
        <span className="mt-1 block text-sm text-ink-secondary">The characters, places and website clips from your earlier videos, kept to use again.</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-faint group-hover:text-ink-muted" aria-hidden />
    </Link>
  );
}
