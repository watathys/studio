"use client";

import { useActionState } from "react";
import { joinWaitlist, type WaitlistState } from "@/app/actions/waitlist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initial: WaitlistState = { status: "idle" };

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}

export function WaitlistForm() {
  const [state, action, pending] = useActionState(joinWaitlist, initial);

  if (state.status === "success") {
    return (
      <div className="rounded-lg border-2 border-background p-8" role="status">
        <p className="text-3xl font-black">You’re on the list.</p>
        <p className="mt-2 text-background/70">We’ll email you when your spot opens.</p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5 text-foreground" noValidate>
      <div>
        <Label htmlFor="email" className="text-background">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          className="mt-2"
          placeholder="you@studio.com"
        />
        <FieldError id="email-error" message={errors.email} />
      </div>

      <div>
        <Label htmlFor="idea" className="text-background">What would you make?</Label>
        <Textarea
          id="idea"
          name="idea"
          required
          maxLength={1000}
          defaultValue={state.values?.idea}
          aria-invalid={!!errors.idea}
          aria-describedby={errors.idea ? "idea-error" : undefined}
          className="mt-2"
          placeholder="A lighthouse keeper who finds a door in the sea…"
        />
        <FieldError id="idea-error" message={errors.idea} />
      </div>

      <div>
        <Label htmlFor="instagramHandle" className="text-background">Instagram handle</Label>
        <Input
          id="instagramHandle"
          name="instagramHandle"
          autoComplete="off"
          autoCapitalize="none"
          defaultValue={state.values?.instagramHandle}
          aria-invalid={!!errors.instagramHandle}
          aria-describedby={errors.instagramHandle ? "ig-error" : undefined}
          className="mt-2"
          placeholder="@yourhandle"
        />
        <FieldError id="ig-error" message={errors.instagramHandle} />
      </div>

      {/* Honeypot: hidden from people and assistive tech, bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" tabIndex={-1} autoComplete="off" />
      </div>

      {state.message ? (
        <p className="text-sm font-medium text-brand" role="alert">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" size="lg" variant="brand" className="w-full" disabled={pending}>
        {pending ? "Joining…" : "Join the waitlist"}
      </Button>
    </form>
  );
}
