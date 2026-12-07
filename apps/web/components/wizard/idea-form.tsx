"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { saveIdea } from "@/app/app/projects/[id]/idea/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function IdeaForm({ projectId, initialIdea }: { projectId: string; initialIdea: string }) {
  const router = useRouter();
  const [idea, setIdea] = useState(initialIdea);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const next = () => {
    setError(null);
    startTransition(async () => {
      const res = await saveIdea(projectId, { idea });
      if (res.ok) router.push(`/app/projects/${projectId}/script`);
      else setError(res.error);
    });
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
    >
      <Label htmlFor="idea" className="sr-only">
        What is the video about?
      </Label>
      <Textarea
        id="idea"
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        required
        autoFocus
        maxLength={1000}
        className="min-h-40 text-lg"
        placeholder="e.g. Why Dickens sold his novels one chapter at a time"
      />

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" variant="brand" size="lg" disabled={pending || idea.trim().length < 3}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Next
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </form>
  );
}
