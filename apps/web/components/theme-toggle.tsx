"use client";

import { Sun, Moon, MonitorSmartphone } from "lucide-react";
import { useTheme } from "@/lib/useTheme";
import type { ThemePreference } from "@/lib/theme";

const ICONS: Record<ThemePreference, React.ReactNode> = {
  light: <Sun className="size-3.5" />,
  dark: <Moon className="size-3.5" />,
  system: <MonitorSmartphone className="size-3.5" />,
};

const LABELS: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

/** Three-state theme toggle: light -> dark -> system -> light. */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, cycleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={cycleTheme}
      className={
        "flex items-center gap-1.5 rounded-card border border-border px-2.5 py-1 text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-navy-950 " +
        (className ?? "")
      }
      title={`Appearance: ${LABELS[preference]}. Click to change.`}
      aria-label={`Appearance: ${LABELS[preference]}. Click to cycle.`}
    >
      {ICONS[preference]}
      <span>{LABELS[preference]}</span>
    </button>
  );
}
