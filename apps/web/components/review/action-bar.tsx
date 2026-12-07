"use client";

import { Check, Columns2, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  version: number;
  versions: number[];
  onVersion: (v: number) => void;
  compareOn: boolean;
  compareVersion: number | null;
  compareChoices: number[];
  onToggleCompare: () => void;
  onCompareVersion: (v: number) => void;

  /** Open notes on this version, from all five hooks. */
  openCount: number;
  onApply: () => void;
  applying: boolean;

  /** Why "Approve" is off, or null when it is on. */
  approveBlocked: string | null;
  canPro: boolean;
  approving: boolean;
  onApprove: (resolution: "1080x1920" | "1440x2560") => void;

  /** What the pipeline is doing now ("Rendering draft: shot 12 of 28"), if anything. */
  activity: string | null;
  failure: string | null;
  /** A newer version has finished since this page loaded. */
  newerVersion: number | null;
  onOpenNewer: () => void;
  error: string | null;
};

const select = "h-11 rounded-full border-2 border-foreground bg-card pl-3 pr-1 text-sm font-semibold";

/**
 * The bottom bar: version, compare, Apply N notes and Approve & render final. On a phone it sits just above the
 * tab bar, with the status line on top and the buttons in a second row.
 */
export function ActionBar(p: Props) {
  const [confirming, setConfirming] = useState(false);
  const askFirst = p.openCount > 0 || p.canPro;

  const approve = (res: "1080x1920" | "1440x2560") => {
    setConfirming(false);
    p.onApprove(res);
  };

  return (
    <div className="sticky bottom-[calc(3.9rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:-mx-8 md:px-8">
      {(p.activity || p.failure || p.newerVersion || p.error || confirming) && (
        <div className="mb-3 space-y-1 text-sm">
          {p.activity && (
            <p role="status" className="flex items-center gap-2 font-semibold">
              <Loader2 className="size-4 animate-spin" />
              {p.activity}
            </p>
          )}
          {p.newerVersion && !p.activity && (
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              <Check className="size-4 text-emerald-600" />
              Version {p.newerVersion} is ready.
              <Button size="sm" onClick={p.onOpenNewer}>
                Open v{p.newerVersion}
              </Button>
            </p>
          )}
          {p.failure && <p role="alert" className="font-semibold text-destructive">{p.failure}</p>}
          {p.error && <p role="alert" className="font-semibold text-destructive">{p.error}</p>}
          {confirming && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-foreground bg-card p-3">
              <p className="mr-auto font-semibold">
                {p.openCount > 0 ? `${p.openCount} note${p.openCount === 1 ? " is" : "s are"} not applied yet. ` : ""}
                Render the final from v{p.version}?
              </p>
              <Button size="sm" onClick={() => approve("1080x1920")}>
                {p.openCount > 0 ? "Render anyway" : "Render"} · 1080 × 1920
              </Button>
              {p.canPro && (
                <Button size="sm" variant="outline" onClick={() => approve("1440x2560")}>
                  Pro · 1440 × 2560
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="review-version">Version</label>
        <select id="review-version" value={p.version} onChange={(e) => p.onVersion(Number(e.target.value))} className={select} aria-label="Version">
          {p.versions.map((v) => (
            <option key={v} value={v}>
              v{v}
            </option>
          ))}
        </select>

        <Button type="button" className="px-3 sm:px-6" variant={p.compareOn ? "default" : "outline"} aria-label="Compare versions side by side" aria-pressed={p.compareOn} disabled={p.compareChoices.length === 0} onClick={p.onToggleCompare} title={p.compareChoices.length === 0 ? "Compare needs a second version" : "Side by side"}>
          <Columns2 />
          <span className="hidden sm:inline">Compare</span>
        </Button>
        {p.compareOn && p.compareVersion !== null && (
          <>
            <span className="text-sm text-muted-foreground">with</span>
            <select value={p.compareVersion} onChange={(e) => p.onCompareVersion(Number(e.target.value))} className={select} aria-label="Compare with version">
              {p.compareChoices.map((v) => (
                <option key={v} value={v}>
                  v{v}
                </option>
              ))}
            </select>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          <Button type="button" className="px-4 sm:px-6" variant={p.openCount > 0 ? "brand" : "outline"} aria-label={`Apply ${p.openCount} note${p.openCount === 1 ? "" : "s"}`} disabled={p.openCount === 0 || p.applying || p.activity !== null} onClick={p.onApply}>
            {p.applying && <Loader2 className="animate-spin" />}
            <span className="sm:hidden">Apply {p.openCount}</span>
            <span className="hidden sm:inline">Apply {p.openCount} note{p.openCount === 1 ? "" : "s"}</span>
          </Button>
          <Button
            type="button"
            className="px-4 sm:px-6"
            aria-label="Approve and render final"
            disabled={p.approveBlocked !== null || p.approving || p.activity !== null}
            title={p.approveBlocked ?? undefined}
            onClick={() => (askFirst ? setConfirming(true) : approve("1080x1920"))}
          >
            {p.approving && <Loader2 className="animate-spin" />}
            <span className="sm:hidden">Approve</span>
            <span className="hidden sm:inline">Approve &amp; render final</span>
          </Button>
        </div>
      </div>
      {p.approveBlocked && <p className={cn("mt-2 text-xs text-muted-foreground")}>{p.approveBlocked}</p>}
    </div>
  );
}
