import Link from "next/link";
import { Button } from "@/components/ui/button";
import { when } from "@/components/brands/format";
import { listBrands } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Brands · Lore Studio" };

export default async function BrandsPage() {
  const brands = await listBrands(await createClient());

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black leading-none tracking-tight sm:text-5xl">Brands</h1>
          <p className="mt-3 text-muted-foreground">Your product, your story shorts, on a schedule.</p>
        </div>
        <Button asChild variant="brand">
          <Link href="/app/brands/new">New brand</Link>
        </Button>
      </div>

      {brands.length === 0 ? (
        <div className="mt-8 rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
          <p className="font-semibold text-foreground">Start with your product.</p>
          <p className="mt-1">
            Connect its GitHub repository or paste its website. We read it, write down what it is and who it is for, and you check it before anything is made.
          </p>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {brands.map(({ brand, inReview, needsYou, nextPost }) => (
            <li key={brand.id}>
              <Link href={`/app/brands/${brand.id}`} className="block rounded-lg border-2 border-input bg-card p-5 transition-colors hover:border-foreground">
                <span className="text-xl font-black">{brand.name}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{brand.source_kind === "github" ? brand.github_repo : brand.source_url}</span>
                <span className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {inReview ? <span className="font-semibold">{inReview} to review</span> : null}
                  {needsYou ? <span className="font-semibold text-destructive">{needsYou} need you</span> : null}
                  {nextPost ? <span className="text-muted-foreground">Next post {when(nextPost, brand.timezone)}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
