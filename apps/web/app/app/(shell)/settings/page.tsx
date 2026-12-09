import { AppearanceCard } from "@/components/app/appearance-card";
import { PageHeader, Panel } from "@/components/app/page-header";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Account · Lore Studio" };

/** The person, not the business: who is signed in and how the app looks. Business settings live with each business. */
export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="max-w-2xl">
      <PageHeader title="Account" description="Settings for each business are under that business." />
      <div className="space-y-6">
        <Panel>
          <h2 className="text-[13px] font-medium text-ink-muted">Signed in as</h2>
          <p className="mt-1 text-[15px] font-medium text-ink">{user?.email}</p>
        </Panel>
        <AppearanceCard />
      </div>
    </div>
  );
}
