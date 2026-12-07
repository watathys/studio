"use client";

import { Sun, Moon, MonitorSmartphone } from "lucide-react";
import { useTheme } from "@/lib/useTheme";
import type { ThemePreference } from "@/lib/theme";

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { id: "light", label: "Light", icon: <Sun className="size-4" /> },
  { id: "dark", label: "Dark", icon: <Moon className="size-4" /> },
  { id: "system", label: "System", icon: <MonitorSmartphone className="size-4" /> },
];

export function AppearanceCard() {
  const { preference, setTheme } = useTheme();

  return (
    <section className="space-y-2">
      <h2 className="label-mono">Appearance</h2>
      <div className="rounded-card border border-border bg-canvas-card p-5 shadow-subtle">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Appearance">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={preference === opt.id}
              onClick={() => setTheme(opt.id)}
              className={`flex-1 flex items-center justify-center gap-2 rounded-card border px-3 py-2.5 text-xs font-medium transition-colors ${
                preference === opt.id
                  ? "border-accent bg-accent-subtle text-accent"
                  : "border-border bg-canvas-subtle text-ink-secondary hover:text-navy-950"
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
