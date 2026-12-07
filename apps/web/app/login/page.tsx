import Link from "next/link";
import { safeRedirectPath } from "@lore/shared";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Log in · Lore Studio" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-10 text-xl font-black tracking-tight">
        Lore Studio<span className="text-brand">.</span>
      </Link>
      <h1 className="mb-8 text-4xl font-black leading-none tracking-tight">Log in</h1>
      <LoginForm
        next={safeRedirectPath(next)}
        initialError={error ? "That sign-in link didn’t work. Try again." : undefined}
      />
    </main>
  );
}
