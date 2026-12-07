"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { slugify } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createStyleAction } from "@/app/creators/styles/actions";
import { Field, FormError } from "./form-bits";

export function NewStyleForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [kind, setKind] = useState<"2d" | "3d">("2d");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    start(async () => {
      const res = await createStyleAction({ name, slug, kind });
      if (res.ok) router.push(`/creators/styles/${res.styleId}`);
      else setError(res.error);
    });
  }

  return (
    <form action={submit} className="space-y-6">
      <Field label="Style name" htmlFor="name">
        <Input
          id="name"
          value={name}
          maxLength={120}
          required
          onChange={(e) => {
            setName(e.target.value);
            if (!slugEdited) setSlug(slugify(e.target.value));
          }}
        />
      </Field>
      <Field
        label="Web address"
        htmlFor="slug"
        hint="Must match the slug in your pack's lore-style.json. It cannot change later."
      >
        <Input
          id="slug"
          value={slug}
          maxLength={40}
          required
          autoCapitalize="none"
          onChange={(e) => {
            setSlugEdited(true);
            setSlug(e.target.value.toLowerCase());
          }}
        />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Kind</legend>
        <div className="flex gap-3">
          {(["2d", "3d"] as const).map((k) => (
            <label
              key={k}
              className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-input px-4 py-2 has-[:checked]:border-foreground has-[:checked]:font-bold"
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {k.toUpperCase()}
            </label>
          ))}
        </div>
      </fieldset>
      <FormError message={error} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creating…" : "Create style"}
      </Button>
    </form>
  );
}
