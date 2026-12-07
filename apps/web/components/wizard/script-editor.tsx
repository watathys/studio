"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Loader2, Plus, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import {
  countWords,
  draftProblems,
  HOOK_LETTERS,
  HOOK_MAX_ON_SCREEN_WORDS,
  HOOK_MAX_SPOKEN_WORDS,
  HOOK_SECONDS,
  MAX_HOOKS,
  OWN_FORMULA,
  WORDS_PER_SECOND,
  type DraftHook,
} from "@lore/shared";
import { rewriteHook, saveScriptDraft, writeNewHook } from "@/app/app/projects/[id]/script/actions";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** `titled` is whether the on-screen text box is open. It is closed unless the hook already has some. */
type Item = Omit<DraftHook, "letter"> & { key: number; titled: boolean };

type Props = {
  projectId: string;
  mode: "paste" | "review";
  initialBody: string;
  initialHooks: DraftHook[];
};

const blank = (key: number): Item => ({ key, formula: OWN_FORMULA, spoken: "", on_screen: "", titled: false });

/**
 * The hooks (one card, one row each) and the script underneath, all editable. The same editor is used after the AI has
 * written a script and when someone pastes their own; only the first one starts with text in it.
 */
export function ScriptEditor({ projectId, mode, initialBody, initialHooks }: Props) {
  const router = useRouter();
  const nextKey = useRef(0);
  const key = () => nextKey.current++;

  const [items, setItems] = useState<Item[]>(() =>
    initialHooks.length ? initialHooks.map((h) => ({ key: key(), formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, titled: h.on_screen.trim().length > 0 })) : [blank(key())],
  );
  const [body, setBody] = useState(initialBody);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [, startTransition] = useTransition();

  const hooks: DraftHook[] = useMemo(
    () => items.map(({ key: _k, titled, on_screen, ...h }, i) => ({ ...h, on_screen: titled ? on_screen : "", letter: HOOK_LETTERS[i]! })),
    [items],
  );
  const problems = draftProblems({ hooks, body });
  const words = countWords(body);
  const seconds = Math.round(words / WORDS_PER_SECOND + HOOK_SECONDS);
  const hasBlankSlot = items.some((i) => !i.spoken.trim());
  const canAddMore = items.length < MAX_HOOKS;
  const bodyEmpty = body.trim().length === 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (fn: (items: Item[]) => Item[]) => {
    setItems(fn);
    setDirty(true);
  };
  const patch = (k: number, over: Partial<Item>) => edit((cur) => cur.map((c) => (c.key === k ? { ...c, ...over } : c)));

  const run = (id: string, task: () => Promise<void>) => {
    setError(null);
    setBusy(id);
    startTransition(async () => {
      try {
        await task();
      } catch {
        setError("Something went wrong. Please try again.");
      } finally {
        setBusy(null);
      }
    });
  };

  const draft = { hooks, body };

  const generateHook = () =>
    run("new-hook", async () => {
      const res = await writeNewHook(projectId, draft);
      if (!res.ok) return setError(res.error);
      const { letter, formula, spoken } = res.hook;
      const at = HOOK_LETTERS.indexOf(letter);
      edit((cur) => (at < cur.length ? cur.map((it, i) => (i === at ? { ...it, formula, spoken } : it)) : [...cur, { ...blank(key()), formula, spoken }]));
    });

  const rewrite = (index: number) =>
    run(`hook-${index}`, async () => {
      const res = await rewriteHook(projectId, HOOK_LETTERS[index]!, draft);
      if (!res.ok) return setError(res.error);
      const { formula, spoken } = res.hook;
      edit((cur) => cur.map((it, i) => (i === index ? { ...it, formula, spoken } : it)));
    });

  const next = () =>
    run("save", async () => {
      const res = await saveScriptDraft(projectId, draft);
      if (!res.ok) return setError(res.error);
      setDirty(false);
      router.push(`/app/projects/${projectId}/style`);
    });

  const locked = busy !== null;

  return (
    <div className="space-y-5">
      <section aria-labelledby="hooks-heading" className="rounded-lg border-2 border-input bg-card">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <h2 id="hooks-heading" className="flex items-center gap-2 text-base font-black tracking-tight">
            {items.length === 1 ? "Hook" : "Hooks"}
            <InfoTip align="start" label="About hooks">
              The first {HOOK_SECONDS} seconds. Each hook is posted as its own version of the video, so you can see which one wins. Up to {MAX_HOOKS}.
            </InfoTip>
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" disabled={locked || bodyEmpty || (!canAddMore && !hasBlankSlot)} onClick={generateHook} title={bodyEmpty ? "Write the script first" : undefined}>
              {busy === "new-hook" ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
              {busy === "new-hook" ? "Writing…" : "New hook"}
            </Button>
            <Button variant="ghost" size="sm" disabled={locked || !canAddMore} onClick={() => edit((cur) => [...cur, blank(key())])}>
              <Plus aria-hidden />
              <span className="hidden sm:inline">Add my own</span>
              <span className="sm:hidden">Add</span>
            </Button>
          </div>
        </div>

        <ul className="mt-1 divide-y divide-input/70">
          {items.map((item, i) => {
            const spoken = countWords(item.spoken);
            const onScreen = countWords(item.on_screen);
            const num = i + 1;
            return (
              <li key={item.key} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <span className="w-14 shrink-0 pt-2.5 text-sm font-black">Hook {num}</span>
                  <div className="min-w-0 flex-1">
                    <Label htmlFor={`hook-${item.key}`} className="sr-only">
                      What hook {num} says
                    </Label>
                    <Textarea
                      id={`hook-${item.key}`}
                      value={item.spoken}
                      rows={1}
                      disabled={busy === `hook-${i}`}
                      onChange={(e) => patch(item.key, { spoken: e.target.value })}
                      className="field-sizing-content min-h-11 resize-none py-2.5 text-base font-semibold leading-snug"
                      placeholder={mode === "paste" && i === 0 ? "Paste your hook" : "What the voice says first"}
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      {item.titled ? (
                        <span className="flex min-w-0 flex-1 items-center gap-1">
                          <Label htmlFor={`onscreen-${item.key}`} className="sr-only">
                            On-screen text for hook {num}
                          </Label>
                          <Input
                            id={`onscreen-${item.key}`}
                            value={item.on_screen}
                            autoFocus={item.on_screen === ""}
                            onChange={(e) => patch(item.key, { on_screen: e.target.value })}
                            className={cn("h-9 text-sm", onScreen > HOOK_MAX_ON_SCREEN_WORDS && "border-destructive")}
                            placeholder="Text shown on screen"
                          />
                          <Button variant="ghost" size="icon" className="size-8" onClick={() => patch(item.key, { titled: false, on_screen: "" })} aria-label={`Remove on-screen text from hook ${num}`}>
                            <X aria-hidden />
                          </Button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => patch(item.key, { titled: true })} className="font-semibold hover:text-foreground">
                          + Add on-screen text
                        </button>
                      )}
                      {spoken > HOOK_MAX_SPOKEN_WORDS && (
                        <span className="shrink-0 font-semibold text-destructive">
                          {spoken}/{HOOK_MAX_SPOKEN_WORDS} words
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button variant="ghost" size="icon" className="size-9" disabled={locked || bodyEmpty} onClick={() => rewrite(i)} aria-label={`Rewrite hook ${num} with AI`} title={bodyEmpty ? "Write the script first" : "Rewrite with AI"}>
                      <RefreshCw className={busy === `hook-${i}` ? "animate-spin" : ""} aria-hidden />
                    </Button>
                    {items.length > 1 && (
                      <Button variant="ghost" size="icon" className="size-9" disabled={locked} onClick={() => edit((cur) => cur.filter((c) => c.key !== item.key))} aria-label={`Remove hook ${num}`}>
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="body-heading" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="body-heading" className="flex items-center gap-2 text-base font-black tracking-tight">
            Script
            <InfoTip align="start" label="About the script">
              One idea per line. This plays after the hook, the same for every hook.
            </InfoTip>
          </h2>
          <p className="text-sm text-muted-foreground">
            {words} words · about {seconds} s with the hook
          </p>
        </div>
        <Label htmlFor="body" className="sr-only">
          Script
        </Label>
        <Textarea
          id="body"
          value={body}
          disabled={locked && busy !== "save"}
          onChange={(e) => {
            setBody(e.target.value);
            setDirty(true);
          }}
          className="field-sizing-content max-h-[45vh] min-h-40 resize-none py-3 text-base leading-relaxed"
          placeholder={mode === "paste" ? "Paste the rest of your script here" : undefined}
        />
      </section>

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
      {problems.length > 0 && !(mode === "paste" && words === 0 && items.every((i) => !i.spoken.trim())) && (
        <ul className="space-y-0.5 text-sm text-muted-foreground" aria-label="To fix before you continue">
          {problems.map((p) => (
            <li key={p}>• {p}</li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between gap-3 border-t pt-5">
        <Button asChild variant="ghost">
          <Link href={`/app/projects/${projectId}/script`}>
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
        <Button variant="brand" size="lg" disabled={locked || problems.length > 0} onClick={next}>
          {busy === "save" ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Next
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}
