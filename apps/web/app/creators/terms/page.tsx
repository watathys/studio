import { redirect } from "next/navigation";
import { DEFAULT_CREATOR_SHARE, PARTNER_TERMS_VERSION } from "@lore/shared";
import { TermsForm } from "@/components/creators/terms-form";
import { loadAcceptance, requireApprovedCreator } from "@/lib/creators/session";
import { partnerTerms, percent } from "@/lib/creators/terms";

export const metadata = { title: "Partner terms · Lore Studio Creators" };

export default async function TermsPage() {
  const { user } = await requireApprovedCreator("/creators/terms");
  if (await loadAcceptance(user.id)) redirect("/creators/styles");

  return (
    <div className="max-w-2xl">
      <h1 className="text-4xl font-black leading-none tracking-tight">Partner terms</h1>
      <p className="mt-2 text-sm text-muted-foreground">Version {PARTNER_TERMS_VERSION}</p>
      <div className="mt-6 space-y-6">
        {partnerTerms(DEFAULT_CREATOR_SHARE).map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-black">{s.title}</h2>
            <p className="mt-1 text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
      <div className="mt-10 rounded-lg border-2 border-foreground p-5">
        <TermsForm sharePercent={percent(DEFAULT_CREATOR_SHARE)} />
      </div>
    </div>
  );
}
