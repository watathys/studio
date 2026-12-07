"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteProject } from "@/app/app/projects/actions";
import { Button } from "@/components/ui/button";

/** A trash can that asks "are you sure?" before it deletes the project. */
export function DeleteProjectButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    setError(null);
    startTransition(async () => {
      const res = await deleteProject(id);
      if (!res.ok) return setError(res.error);
      dialog.current?.close();
      router.refresh();
    });
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
        aria-label={`Delete ${title}`}
        title="Delete project"
        className="text-muted-foreground hover:text-destructive"
      >
        <Trash2 aria-hidden />
      </Button>

      <dialog
        ref={dialog}
        onCancel={(e) => pending && e.preventDefault()}
        aria-labelledby={`delete-${id}`}
        className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-lg border-2 border-foreground bg-card p-6 text-foreground backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <h2 id={`delete-${id}`} className="text-xl font-black leading-tight">
          Delete this project?
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{title}</span> and everything made for it will be deleted. This cannot be undone.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" disabled={pending} onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button variant="brand" disabled={pending} onClick={confirm} className="bg-destructive hover:bg-destructive/90">
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
            Delete
          </Button>
        </div>
      </dialog>
    </>
  );
}
