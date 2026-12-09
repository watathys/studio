"use client";

import { useEffect } from "react";

/** Marketing pages are always light. The pre-paint script covers full loads; this covers client navigation from /app. */
export function ForceLight() {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  return null;
}
