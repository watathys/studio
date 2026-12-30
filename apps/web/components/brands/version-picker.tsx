import type { ScriptVersion } from "@lore/shared";
import { cn } from "@/lib/utils";

type Props = { name: string; versions: readonly Pick<ScriptVersion, "name" | "hooks" | "recommended">[]; picked: number; onPick: (index: number) => void };

/** The ways the same video was told, each with its best opening line. Changes made to one are kept while looking at another. */
export function VersionPicker({ name, versions, picked, onPick }: Props) {
  const best = versions.find((v) => v.recommended);
  return (
    <>
      <div role="radiogroup" aria-label="Choose a version of the script" className="grid gap-2 sm:grid-cols-3">
        {versions.map((v, i) => (
          <label
            key={v.name}
            className={cn(
              "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
              picked === i ? "border-accent bg-accent-subtle ring-1 ring-accent" : "border-border bg-canvas-card hover:border-border-strong",
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={picked === i} onChange={() => onPick(i)} />
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold text-ink">{v.name}</span>
              {v.recommended ? <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white dark:text-[rgb(8_16_28)]">Recommended</span> : null}
            </span>
            <span className="line-clamp-3 text-[13px] leading-snug text-ink-secondary">{v.hooks[0]?.spoken}</span>
          </label>
        ))}
      </div>
      {best ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          <span className="font-semibold text-ink">Why {best.name}:</span> {best.recommended}
        </p>
      ) : null}
    </>
  );
}
