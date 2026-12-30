"use client";

import { useCallback, useEffect, useState } from "react";

type Change<T> = T | ((now: T) => T);

/**
 * State that is still there when you come back to the page, until the browser tab is closed. The page is first drawn
 * with `initial`, as on the server, and what was kept is put in right after.
 */
export function useKept<T>(key: string, initial: T): [T, (change: Change<T>) => void, () => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const kept = sessionStorage.getItem(key);
      if (kept !== null) setValue(JSON.parse(kept) as T);
    } catch (e: unknown) {
      console.warn("[drafts] could not read what was kept:", e);
    }
  }, [key]);

  const change = useCallback(
    (next: Change<T>) =>
      setValue((now) => {
        const value = typeof next === "function" ? (next as (now: T) => T)(now) : next;
        try {
          sessionStorage.setItem(key, JSON.stringify(value));
        } catch (e: unknown) {
          // A full or blocked storage only means the edits do not outlive this page.
          console.warn("[drafts] could not keep this:", e);
        }
        return value;
      }),
    [key],
  );

  const forget = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch (e: unknown) {
      console.warn("[drafts] could not forget this:", e);
    }
  }, [key]);

  return [value, change, forget];
}
