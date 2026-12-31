import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { ClipCard, DrawingCard } from "@/components/brands/asset-cards";
import { loadAssets, type DrawingView } from "@/lib/brands/assets";
import { brandPage } from "@/lib/brands/context";

export const metadata = { title: "Brand assets · Lore Studio" };

const DRAWN: { kind: DrawingView["kind"]; title: string }[] = [
  { kind: "person", title: "Characters" },
  { kind: "place", title: "Settings" },
  { kind: "object", title: "Objects" },
];

export default async function AssetsPage({ params }: { params: Promise<{ id: string }> }) {
  const brand = await (await brandPage(params)).brand;
  const { clips, drawings } = await loadAssets(brand.id);
  const groups = DRAWN.map((g) => ({ ...g, items: drawings.filter((d) => d.kind === g.kind) })).filter((g) => g.items.length > 0);

  return (
    <>
      <Link href={`/app/brands/${brand.id}/settings`} className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Settings
      </Link>
      <PageHeader title="Brand assets" description="Everything made for your earlier videos. New videos use it again where it fits, so it does not have to be made twice." />
      {clips.length + drawings.length === 0 ? (
        <EmptyState title="Nothing here yet">
          The characters and settings drawn for your videos are kept here, and so are clips of your website once a video shows it.
        </EmptyState>
      ) : (
        <div className="space-y-12">
          <Group title="Clips of your website">
            {clips.length ? (
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {clips.map((c) => (
                  <ClipCard key={c.id} brandId={brand.id} clip={c} />
                ))}
              </ul>
            ) : (
              <p className="max-w-2xl text-[15px] text-ink-secondary">
                None yet. Your website is filmed the first time a video needs to show it. Want the pages behind your sign-in filmed too?{" "}
                <Link href={`/app/brands/${brand.id}/settings#demo-login`} className="font-medium text-accent underline-offset-4 hover:underline">
                  Add a demo login
                </Link>
                .
              </p>
            )}
          </Group>
          {groups.map((g) => (
            <Group key={g.kind} title={g.title}>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {g.items.map((d) => (
                  <DrawingCard key={d.id} drawing={d} />
                ))}
              </ul>
            </Group>
          ))}
        </div>
      )}
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-[15px] font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
