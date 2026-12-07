"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Lightweight, dependency-free page transition: replays a short fade+rise
 * animation whenever the route changes. The animation itself is defined in
 * globals.css as `.page-transition-enter`, and is automatically neutralized
 * by the app-wide `prefers-reduced-motion` media query there.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [renderKey, setRenderKey] = useState(0);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      setRenderKey((k) => k + 1);
    }
  }, [pathname]);

  return (
    <div key={renderKey} className="page-transition-enter">
      {children}
    </div>
  );
}
