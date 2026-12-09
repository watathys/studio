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
    <p id={id} className="mt-1.5 text-sm font-medium text-risk-caution">
      {message}
    </p>
  );
}

export function WaitlistForm() {
  const [state, action, pending] = useActionState(joinWaitlist, initial);

  if (state.status === "success") {
    return (
      <div className="self-start rounded-2xl border border-border bg-canvas-card p-8 shadow-subtle" role="status">
        <p className="type-display text-3xl text-navy-950">You’re on the list.</p>
        <p className="mt-2 text-ink-secondary">We’ll email you when your spot opens.</p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <Label htmlFor="email" className="text-ink">Work email</Label>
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
          placeholder="you@company.com"
        />
        <FieldError id="email-error" message={errors.email} />
      </div>

      <div>
        <Label htmlFor="idea" className="text-ink">What does your product do?</Label>
        <Textarea
          id="idea"
          name="idea"
          required
          maxLength={1000}
          defaultValue={state.values?.idea}
          aria-invalid={!!errors.idea}
          aria-describedby={errors.idea ? "idea-error" : undefined}
          className="mt-2"
          placeholder="One or two lines is plenty."
        />
        <FieldError id="idea-error" message={errors.idea} />
      </div>

      {/* Honeypot: hidden from people and assistive tech, bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" tabIndex={-1} autoComplete="off" />
      </div>

      {state.message ? (
        <p className="text-sm font-medium text-risk-caution" role="alert">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending ? "Joining…" : "Join the waitlist"}
      </Button>
    </form>
  );
}
