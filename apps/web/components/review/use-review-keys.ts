"use client";

import { useEffect } from "react";

type Keys = { onStep: (delta: number) => void; onToggle: () => void };

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
const pressable = (el: EventTarget | null) => el instanceof HTMLElement && ["BUTTON", "A", "SUMMARY"].includes(el.tagName);

/**
 * Left and right arrows step one frame (Shift: ten), Space plays and pauses. Ignored while typing in a note, and
 * Space is left alone on a focused button, so keyboard use of the rest of the page still works.
 */
export function useReviewKeys({ onStep, onToggle }: Keys) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || typing(e.target)) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        onStep((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
      } else if (e.key === " " && !pressable(e.target)) {
        e.preventDefault();
        onToggle();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onStep, onToggle]);
}
