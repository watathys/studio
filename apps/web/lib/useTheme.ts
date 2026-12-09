"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_THEME, ThemePreference, applyThemePreference, getStoredThemePreference, watchSystemTheme } from "./theme";

/**
 * The person's theme choice. The stored value is read after mount (the server cannot see it), and nothing is applied
 * until then, so a saved "dark" is never overwritten by the default on first render.
 */
export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference | null>(null);

  useEffect(() => {
    setPreference(getStoredThemePreference());
  }, []);

  useEffect(() => {
    if (preference) applyThemePreference(preference);
  }, [preference]);

  useEffect(() => {
    if (preference !== "system") return;
    return watchSystemTheme(() => applyThemePreference("system"));
  }, [preference]);

  const setTheme = useCallback((pref: ThemePreference) => setPreference(pref), []);

  return { preference: preference ?? DEFAULT_THEME, setTheme };
}
