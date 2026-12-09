import Link from "next/link";
import { safeRedirectPath } from "@lore/shared";
import { LoginForm } from "@/components/auth/login-form";
import { ForceLight } from "@/components/landing/force-light";

export const metadata = { title: "Log in · Lore Studio" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <ForceLight />
      <Link href="/" className="mb-12 font-serif text-[22px] tracking-[-0.02em] text-navy-950">
        Lore Studio
      </Link>
      <h1 className="type-display text-5xl text-navy-950">Log in</h1>
      <p className="mb-8 mt-3 text-ink-secondary">Your brands, briefs and video queue are waiting.</p>
      <LoginForm
        next={safeRedirectPath(next)}
        initialError={error ? "That sign-in link didn’t work. Try again." : undefined}
      />
    </main>
  );
}
