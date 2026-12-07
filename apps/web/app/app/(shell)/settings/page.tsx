import { PagePlaceholder } from "@/components/app/page-placeholder";
import { AppearanceCard } from "@/components/app/appearance-card";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Settings · Lore Studio" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="max-w-2xl space-y-6">
      <PagePlaceholder title="Settings" description="Your account.">
        Signed in as <span className="font-bold text-ink">{user?.email}</span>
      </PagePlaceholder>
      <AppearanceCard />
    </div>
  );
}
