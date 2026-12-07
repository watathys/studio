"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applyAction } from "@/app/creators/apply/actions";
import { Field, FormError } from "./form-bits";

const LINK_ROWS = 3;

export function ApplyForm({ suggestedName }: { suggestedName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(form: FormData) {
    const text = (k: string) => String(form.get(k) ?? "").trim();
    const links = Array.from({ length: LINK_ROWS }, (_, i) => ({ label: text(`label${i}`), url: text(`url${i}`) })).filter(
      (l) => l.label || l.url,
    );
    setError(null);
    start(async () => {
      const res = await applyAction({
        handle: text("handle").toLowerCase(),
        public_name: text("public_name"),
        pitch: text("pitch"),
        portfolio_url: text("portfolio_url") || null,
        bio: text("bio"),
        links,
      });
      if (res.ok) router.push("/creators");
      else setError(res.error);
    });
  }

  return (
    <form action={submit} className="space-y-6">
      <Field label="Name shown on your styles" htmlFor="public_name">
        <Input id="public_name" name="public_name" defaultValue={suggestedName} maxLength={80} required />
      </Field>
      <Field
        label="Handle"
        htmlFor="handle"
        hint="3-30 lowercase letters, digits or dashes. Part of your public profile."
      >
        <Input id="handle" name="handle" pattern="[a-z0-9][a-z0-9\-]{1,28}[a-z0-9]" maxLength={30} required autoCapitalize="none" />
      </Field>
      <Field
        label="What will you make?"
        htmlFor="pitch"
        hint="Describe the look and what stories it suits. Link to anything you have made."
      >
        <Textarea id="pitch" name="pitch" minLength={20} maxLength={2000} required />
      </Field>
      <Field label="Portfolio link (optional)" htmlFor="portfolio_url">
        <Input id="portfolio_url" name="portfolio_url" type="url" placeholder="https://" maxLength={500} />
      </Field>
      <Field label="Short bio for your style pages (optional)" htmlFor="bio">
        <Textarea id="bio" name="bio" maxLength={500} className="min-h-20" />
      </Field>
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Links shown on your style pages (optional)</legend>
        {Array.from({ length: LINK_ROWS }, (_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[10rem_1fr]">
            <Input name={`label${i}`} placeholder="Instagram" maxLength={40} aria-label={`Link ${i + 1} label`} />
            <Input name={`url${i}`} type="url" placeholder="https://" maxLength={500} aria-label={`Link ${i + 1} address`} />
          </div>
        ))}
      </fieldset>
      <FormError message={error} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send application"}
      </Button>
    </form>
  );
}
