"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ThemePreference,
  applyThemePreference,
  getStoredThemePreference,
  watchSystemTheme,
} from "./theme";

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    getStoredThemePreference(),
  );

  useEffect(() => {
    applyThemePreference(preference);
  }, [preference]);

  useEffect(() => {
    if (preference !== "system") return;
    return watchSystemTheme(() => applyThemePreference("system"));
  }, [preference]);

  const setTheme = useCallback((pref: ThemePreference) => {
    setPreference(pref);
  }, []);

  const cycleTheme = useCallback(() => {
    setPreference((prev) => {
      const next: ThemePreference =
        prev === "light" ? "dark" : prev === "dark" ? "system" : "light";
      return next;
    });
  }, []);

  return { preference, setTheme, cycleTheme };
}
