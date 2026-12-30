"use client";

import { Smartphone } from "lucide-react";
import { PHONE_COVERS } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const share = (n: number) => `${n * 100}%`;

/** Stripes, so the shade also shows on a dark picture. */
const STRIPES = "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.14) 0 1.5px, transparent 1.5px 9px)";

/** Shades what a phone hides: the sides it cuts off, and the places where Instagram puts its own buttons and words. */
export function PhoneCovers({ on }: { on: boolean }) {
  return (
    <div
      aria-hidden
      data-testid="phone-covers"
      className={cn("pointer-events-none absolute inset-0 transition-opacity duration-150 ease-out motion-reduce:transition-none", on ? "opacity-100" : "opacity-0")}
    >
      {PHONE_COVERS.map((c) => (
        <span
          key={c.id}
          style={{ left: share(c.x0), top: share(c.y0), width: share(c.x1 - c.x0), height: share(c.y1 - c.y0), backgroundImage: STRIPES }}
          className="absolute bg-black/65"
        />
      ))}
    </div>
  );
}

/** Turns the shading on and off, and says what it means. */
export function PhoneViewToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div>
      <Button type="button" variant="ghost" className="w-full" onClick={() => onChange(!on)}>
        <Smartphone aria-hidden />
        {on ? "Hide phone view" : "Show phone view"}
      </Button>
      <p role="status" className="text-center text-sm text-ink-secondary">
        {on ? "Instagram cuts off or covers the shaded parts. TikTok and YouTube are close to this." : null}
      </p>
    </div>
  );
}
