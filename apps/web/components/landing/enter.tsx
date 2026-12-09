"use client";

import { motion, useReducedMotion } from "motion/react";

type Props = { children: React.ReactNode; delay?: number; className?: string };

/** The hero's one entrance on load: a short rise on a critically damped spring. Reduced motion: a plain fade. */
export function Enter({ children, delay = 0, className }: Props) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0.2, delay } : { type: "spring", bounce: 0, duration: 0.6, delay }}
    >
      {children}
    </motion.div>
  );
}
