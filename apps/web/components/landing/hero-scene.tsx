"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { Check, Pause, Play } from "lucide-react";

/* The hero's picture: a repo turning into a video. Sample content throughout, not a customer. */

const STEPS = [
  { label: "Reading your repo", detail: "README · CHANGELOG · this week’s PRs" },
  { label: "Writing the script", detail: "Hook: “Offline mode is here.”" },
  { label: "Rendering in Ink Mill", detail: "9:16 · 22 seconds · captions on" },
  { label: "Ready for you", detail: "Approve it and it posts. Edit it and it doesn’t." },
] as const;
const LAST = STEPS.length - 1;
const STEP_MS = 3000;

const DIFF = [
  { sign: "+", text: "sync queue persists to disk" },
  { sign: "+", text: "retry uploads when back online" },
  { sign: "+", text: "offline badge on every deck" },
  { sign: "−", text: "drop stale cache on launch" },
];

const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** Pointer parallax: each layer moves by its depth, smoothed by a spring so it never jitters. */
function useDepth(x: MotionValue<number>, y: MotionValue<number>, depth: number) {
  const sx = useSpring(useTransform(x, (v) => v * depth), { stiffness: 120, damping: 20 });
  const sy = useSpring(useTransform(y, (v) => v * depth), { stiffness: 120, damping: 20 });
  return { x: sx, y: sy };
}

function Float({
  children,
  className,
  delay,
  depth,
  px,
  py,
  from,
}: {
  children: React.ReactNode;
  className: string;
  delay: number;
  depth: number;
  px: MotionValue<number>;
  py: MotionValue<number>;
  from: { x?: number; y?: number };
}) {
  const reduce = useReducedMotion();
  const offset = useDepth(px, py, depth);
  return (
    <motion.div className={className} style={reduce ? undefined : offset}>
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, ...from }}
        animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
        transition={reduce ? { duration: 0.2 } : { ...SPRING, duration: 0.7, delay }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function CommitCard({ step }: { step: number }) {
  return (
    <div className="w-[248px] rounded-2xl border border-border bg-canvas-card/90 p-3.5 shadow-[0_24px_48px_-24px_rgb(10_14_31/0.3)] backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-risk-safe" aria-hidden />
        <p className="truncate font-mono text-[11.5px] font-semibold text-ink">feat: offline mode for decks</p>
      </div>
      <ul className="mt-2.5 space-y-1 font-mono text-[11px]">
        {DIFF.map((d, i) => (
          <motion.li
            key={d.text}
            className={`flex gap-2 rounded px-1.5 py-0.5 ${
              d.sign === "+" ? "bg-risk-safe-bg text-risk-safe" : "bg-risk-caution-bg text-risk-caution"
            }`}
            animate={{ opacity: step === 0 ? [0.25, 1] : 1 }}
            transition={{ duration: 0.4, delay: step === 0 ? i * 0.18 : 0 }}
          >
            <span aria-hidden>{d.sign}</span>
            <span className="truncate">{d.text}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function StatusCard({ shown }: { shown: number }) {
  const current = STEPS[shown] ?? STEPS[0];
  const isReady = shown === LAST;
  return (
    <div
      className="w-[268px] rounded-2xl border border-border bg-canvas-card/95 p-4 shadow-[0_28px_56px_-24px_rgb(10_14_31/0.35)] backdrop-blur-xl"
      aria-live="polite"
    >
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] text-ink-muted">github.com/you/your-app</p>
        <div className="flex gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s.label} className="relative h-1 w-5 overflow-hidden rounded-full bg-border">
              <motion.span
                className="absolute inset-0 origin-left rounded-full bg-accent"
                initial={false}
                animate={{ scaleX: shown >= i ? 1 : 0 }}
                transition={{ duration: shown === i ? STEP_MS / 1000 : 0.3, ease: shown === i ? "linear" : EASE_OUT }}
              />
            </span>
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.label}
          initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
          transition={SPRING}
          className="mt-3"
        >
          <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            {isReady ? (
              <motion.span
                className="grid size-5 place-items-center rounded-full bg-risk-safe text-white"
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", bounce: 0.45, duration: 0.5 }}
              >
                <Check className="size-3" strokeWidth={3} />
              </motion.span>
            ) : (
              <span className="relative grid size-5 place-items-center" aria-hidden>
                <span className="absolute size-2.5 animate-ping rounded-full bg-accent/40" />
                <span className="size-2 rounded-full bg-accent" />
              </span>
            )}
            {current.label}
          </p>
          <p className="mt-1 text-[13px] leading-snug text-ink-muted">{current.detail}</p>
          {isReady ? (
            <div className="mt-3 flex gap-2" aria-hidden>
              <span className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-accent text-[13px] font-semibold text-white">
                Approve
              </span>
              <span className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-border-strong text-[13px] font-semibold text-ink">
                Edit script
              </span>
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** A curved wire from the commit card into the phone, with a pulse running along it while the reel plays. */
function Wire({ isRunning }: { isRunning: boolean }) {
  const d = "M 30 20 C 120 10, 150 90, 232 120";
  return (
    <svg className="pointer-events-none absolute left-[4%] top-[17%] hidden h-[140px] w-[240px] sm:block" viewBox="0 0 240 140" fill="none" aria-hidden>
      <path d={d} stroke="rgb(47 91 255 / 0.22)" strokeWidth="1.5" strokeDasharray="4 5" />
      {isRunning ? (
        <motion.circle
          r="4"
          fill="rgb(47 91 255)"
          style={{ offsetPath: `path("${d}")` }}
          initial={{ offsetDistance: "0%", opacity: 0 }}
          animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.6 }}
        />
      ) : null}
    </svg>
  );
}

type Props = { videoUrl: string; posterUrl: string };

export function HeroScene({ videoUrl, posterUrl }: Props) {
  const reduce = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const isRunning = isPlaying && !reduce;
  const shown = reduce ? LAST : step;

  const px = useMotionValue(0);
  const py = useMotionValue(0);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isRunning) void video.play().catch(() => setIsPlaying(false));
    else video.pause();
  }, [isRunning]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  }

  const phoneDepth = useDepth(px, py, -10);

  return (
    <div
      className="relative mx-auto h-[600px] w-full max-w-[560px] [perspective:1400px] sm:h-[640px]"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
    >
      {/* Phone */}
      <motion.div className="absolute right-[6%] top-[4%] w-[290px] sm:right-[8%] sm:w-[300px]" style={reduce ? undefined : phoneDepth}>
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: 28, rotateX: 10, y: 60, scale: 0.94 }}
          animate={{ opacity: 1, rotateY: -7, rotateX: 3, y: 0, scale: 1 }}
          transition={reduce ? { duration: 0.2 } : { type: "spring", bounce: 0, duration: 1.1, delay: 0.15 }}
          className="relative aspect-[9/16] rounded-[2.4rem] bg-[rgb(14_16_24)] p-[8px] shadow-[0_60px_100px_-40px_rgb(10_14_31/0.55),0_30px_60px_-30px_rgb(47_91_255/0.35),inset_0_0_0_1.5px_rgb(255_255_255/0.08)] [transform-style:preserve-3d]"
        >
          <video
            ref={videoRef}
            className="size-full rounded-[2rem] object-cover"
            src={videoUrl}
            poster={posterUrl}
            autoPlay={!reduce}
            loop
            muted
            playsInline
            preload="metadata"
            aria-label="A video made by Lore Studio in the Ink Mill style"
          />
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isRunning ? "Pause the demo" : "Play the demo"}
            className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-black/40 text-white backdrop-blur-md transition-transform duration-100 active:scale-[0.94] [&_svg]:size-4"
          >
            {isRunning ? <Pause /> : <Play />}
          </button>
        </motion.div>
      </motion.div>

      <Wire isRunning={isRunning} />

      <Float className="absolute left-0 top-[2%] hidden sm:block" delay={0.55} depth={22} px={px} py={py} from={{ x: -30 }}>
        <CommitCard step={shown} />
      </Float>

      <Float className="absolute right-0 top-[44%] hidden sm:block" delay={0.75} depth={30} px={px} py={py} from={{ x: 30 }}>
        <div className="rounded-full border border-border bg-canvas-card/90 px-3.5 py-2 text-[12.5px] shadow-[0_16px_32px_-16px_rgb(10_14_31/0.3)] backdrop-blur-xl">
          <span className="text-ink-muted">Voice </span>
          <span className="font-medium text-ink">warm, quick, a little dry</span>
        </div>
      </Float>

      <Float className="absolute bottom-[3%] left-[2%] sm:left-[-2%]" delay={0.9} depth={16} px={px} py={py} from={{ y: 30 }}>
        <StatusCard shown={shown} />
      </Float>
    </div>
  );
}
