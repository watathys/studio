"use client";

import { usePathname } from "next/navigation";

/**
 * Lightweight, dependency-free page transition: a short fade and rise each time the route changes. The new path is the
 * key, so a page is built once, not built and then thrown away to restart the animation. The animation itself is in
 * globals.css as `.page-transition-enter`, and `prefers-reduced-motion` switches it off there.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <div key={usePathname()} className="page-transition-enter">
      {children}
    </div>
  );
}
