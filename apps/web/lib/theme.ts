export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "lore_studio_theme";

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // ignore
  }
  return "system";
}

export function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  return systemPrefersDark();
}

/** Applies the `.dark` class to <html> and persists the preference. */
export function applyThemePreference(pref: ThemePreference): void {
  const isDark = resolveIsDark(pref);
  document.documentElement.classList.toggle("dark", isDark);
  try {
    if (pref === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Private browsing / quota — theme just won't persist across reloads.
  }
}

/** Subscribes to OS-level theme changes while preference is "system". */
export function watchSystemTheme(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => onChange();
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Inline, pre-hydration script source: sets `.dark` on <html> before paint
 * so there is no flash of the wrong theme. Stringified into a <script> tag
 * in the root layout. Keep this in sync with STORAGE_KEY above. */
export const NO_FLASH_THEME_SCRIPT = `(function(){try{var k="${STORAGE_KEY}";var v=localStorage.getItem(k);var d=v==="dark"||(v!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
