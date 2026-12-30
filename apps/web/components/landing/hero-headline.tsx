"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const LEAD = ["Fun", "animated", "videos", "with", "a", "shout-out", "to", "your"];
const PRODUCTS = ["app.", "shop.", "café.", "game."];
const PRODUCT_MS = 2400;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** Words rise out of a blur one after another, then the product keeps changing: the page's first moment. */
export function HeroHeadline() {
  const reduce = useReducedMotion();
  const [product, setProduct] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setProduct((p) => (p + 1) % PRODUCTS.length), PRODUCT_MS);
    return () => clearInterval(id);
  }, [reduce]);

  const wordIn = (i: number) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: "0.35em", filter: "blur(10px)" },
          animate: { opacity: 1, y: "0em", filter: "blur(0px)" },
          transition: { duration: 0.7, ease: EASE_OUT, delay: 0.08 + i * 0.06 },
        };

  return (
    <h1 id="hero-heading" className="type-display text-[clamp(2.75rem,5.4vw,5rem)] text-navy-950">
      <span className="sr-only">Fun animated videos with a shout-out to your product.</span>
      <span aria-hidden>
        {LEAD.map((w, i) => (
          <motion.span key={w} className="mr-[0.24em] inline-block" {...wordIn(i)}>
            {w}
          </motion.span>
        ))}
        <motion.span className="relative inline-flex overflow-hidden pb-[0.1em] align-bottom" {...wordIn(LEAD.length)}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={PRODUCTS[product]}
              className="inline-block italic text-accent"
              initial={{ y: "100%", opacity: 0, filter: "blur(6px)" }}
              animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
              exit={{ y: "-100%", opacity: 0, filter: "blur(6px)" }}
              transition={{ type: "spring", bounce: 0, duration: 0.55 }}
            >
              {PRODUCTS[product]}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </span>
    </h1>
  );
}
