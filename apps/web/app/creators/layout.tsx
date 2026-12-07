import Link from "next/link";
import { getUser, isAdmin } from "@/lib/creators/session";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Creators · Lore Studio" };

export default async function CreatorsLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getUser();
  const admin = user ? await isAdmin(user.id) : false;

  const links = user
    ? [
        { href: "/creators/styles", label: "My styles" },
        { href: "/creators/dashboard", label: "Earnings" },
        ...(admin ? [{ href: "/creators/review", label: "Review" }] : []),
      ]
    : [];

  return (
    <div className="min-h-dvh">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
          <Link href="/creators" className="text-lg font-black tracking-tight">
            Lore Studio<span className="text-brand">.</span> <span className="font-semibold">Creators</span>
          </Link>
          <nav aria-label="Creators" className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="underline-offset-4 hover:underline">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto">
            {user ? (
              <form action="/auth/signout" method="post">
                <Button type="submit" variant="ghost" size="sm">
                  Log out
                </Button>
              </form>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link href="/login?next=%2Fcreators">Log in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-24 pt-10">{children}</main>
    </div>
  );
}
