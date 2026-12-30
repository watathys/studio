import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { countOf, sourceLabel, when } from "@/components/brands/format";
import { Button } from "@/components/ui/button";
import { listBrands } from "@/lib/brands/data";
import { CONNECT_ERRORS } from "@/lib/social/connect";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Your businesses · Lore Studio" };

/** Every business this account runs, for people with more than one. Most founders never need this page. */
export default async function BrandsPage({ searchParams }: { searchParams: Promise<{ connect?: string }> }) {
  const [brands, query] = await Promise.all([createClient().then(listBrands), searchParams]);

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Your businesses"
        description="Each one has its own brief, ideas, videos and calendar."
        actions={
          <Button asChild>
            <Link href="/app/brands/new">
              <Plus />
              Add a business
            </Link>
          </Button>
        }
      />

      {query.connect === "expired" ? (
        <p role="alert" className="mb-6 rounded-xl bg-risk-caution-bg px-4 py-3 text-sm text-ink">
          {CONNECT_ERRORS.expired}
        </p>
      ) : null}

      {brands.length === 0 ? (
        <EmptyState
          title="Start with your product"
          action={
            <Button asChild>
              <Link href="/app/brands/new">Connect your business</Link>
            </Button>
          }
        >
          Connect its GitHub repo or paste its website. Lore reads it, writes down what it is and who it is for, and you check it before anything is made.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {brands.map(({ brand, waiting, nextPost }) => (
            <li key={brand.id}>
              <Link
                href={`/app/brands/${brand.id}`}
                className="group flex h-full flex-col rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-elevated"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent text-base font-semibold text-white" aria-hidden>
                    {brand.name.slice(0, 1).toUpperCase()}
                  </span>
                  <ArrowUpRight className="size-4 text-ink-faint transition-colors group-hover:text-accent" aria-hidden />
                </span>
                <span className="mt-4 font-serif text-2xl tracking-[-0.01em] text-navy-950">{brand.name}</span>
                <span className="mt-0.5 truncate font-mono text-[12px] text-ink-muted">{sourceLabel(brand)}</span>
                <span className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-border-subtle pt-3 text-[13px]">
                  {waiting.scripts ? <span className="font-medium text-accent">{countOf(waiting.scripts, "script")} to read</span> : null}
                  {waiting.review ? <span className="font-medium text-accent">{countOf(waiting.review, "video")} to review</span> : null}
                  <span className="text-ink-secondary">{nextPost ? `Next post ${when(nextPost, brand.timezone)}` : "Nothing scheduled"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
