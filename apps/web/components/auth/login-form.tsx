"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

type Status = "idle" | "sending" | "sent" | "error";

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [status, setStatus] = useState<Status>(initialError ? "error" : "idle");
  const [message, setMessage] = useState<string | undefined>(initialError);

  const redirectTo = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendMagicLink(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    if (!email) return;
    setStatus("sending");
    setMessage(undefined);
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    } else {
      setStatus("sent");
    }
  }

  async function signInWithGoogle() {
    setMessage(undefined);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-border bg-canvas-card p-6 shadow-subtle" role="status">
        <p className="text-lg font-bold">Check your email.</p>
        <p className="mt-1 text-muted-foreground">
          We sent a sign-in link. Open it in this same browser.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={signInWithGoogle}>
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <form action={sendMagicLink} className="space-y-3">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@company.com" />
        <Button type="submit" size="lg" className="w-full" disabled={status === "sending"}>
          <Mail />
          {status === "sending" ? "Sending…" : "Email me a magic link"}
        </Button>
      </form>

      {message ? (
        <p className="text-sm font-medium text-risk-caution" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
