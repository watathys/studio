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
      <h2 className="text-[15px] font-semibold text-ink">Appearance</h2>
      <div className="rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle">
        <p className="mb-3 text-sm text-ink-secondary">Light unless you choose otherwise. System follows your device.</p>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Appearance">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={preference === opt.id}
              onClick={() => setTheme(opt.id)}
              className={`flex-1 flex items-center justify-center gap-2 min-h-11 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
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
