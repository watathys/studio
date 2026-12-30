"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { splitIdeas, type BrandItem } from "@lore/shared";
import { approveOne, rejectOne, undoReject } from "@/app/app/(shell)/brands/[id]/ideas/actions";
import type { ActionResult } from "@/lib/action-helpers";
import { IdeaCard } from "./idea-card";
import { NoticeBar, noticeActionClass, type Notice } from "./notice-bar";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type Props = {
  brandId: string;
  ideas: readonly BrandItem[];
  /** Shown when no idea is left. */
  empty: React.ReactNode;
};

/** The ideas nobody has decided on. A decision takes the card away at once; if saving it fails, the card comes back with why. */
export function IdeaList({ brandId, ideas, empty }: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [notice, setNotice] = useState<Notice | null>(null);

  const bringBack = (id: string) => setGone((g) => new Set([...g].filter((x) => x !== id)));

  const decide = async (item: BrandItem, save: () => Promise<ActionResult>, done: Notice) => {
    setErrors(({ [item.id]: _old, ...rest }) => rest);
    setGone((g) => new Set([...g, item.id]));
    setNotice(done);
    const result = await save().catch((): ActionResult => ({ ok: false, error: "We could not reach the server. Check your connection and try again." }));
    if (result.ok) return router.refresh();
    bringBack(item.id);
    setNotice(null);
    setErrors((e) => ({ ...e, [item.id]: result.error }));
  };

  const approve = (item: BrandItem, founderNote?: string) =>
    decide(item, () => approveOne(brandId, item.id, founderNote), {
      id: `approved-${item.id}`,
      text: item.purpose === "spec_ad" ? "Approved. It is ready to generate." : "Approved. Its script is being written.",
      action: (
        <Link href={`/app/brands/${brandId}/generate`} className={noticeActionClass}>
          Open Video generation
        </Link>
      ),
    });

  const undo = async (item: BrandItem) => {
    const result = await undoReject(brandId, item.id);
    if (!result.ok) return setNotice({ id: `undo-failed-${item.id}`, text: result.error });
    bringBack(item.id);
    setNotice(null);
    router.refresh();
  };

  const reject = (item: BrandItem) =>
    decide(item, () => rejectOne(brandId, item.id), {
      id: `rejected-${item.id}`,
      text: `Rejected “${item.title}”.`,
      action: (
        <button type="button" onClick={() => void undo(item)} className={noticeActionClass}>
          Undo
        </button>
      ),
    });

  const { now, earlier } = splitIdeas(ideas.filter((i) => !gone.has(i.id)));
  const cards = (items: readonly BrandItem[]) => (
    <ul className="grid gap-4 lg:grid-cols-2">
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout={reduce ? false : "position"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, ...(reduce ? {} : { scale: 0.97 }), transition: { duration: 0.15, ease: EASE_OUT } }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            <IdeaCard item={item} busy={gone.has(item.id)} error={errors[item.id] ?? null} onApprove={(note) => void approve(item, note)} onReject={() => void reject(item)} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );

  return (
    <>
      {now.length ? cards(now) : empty}
      {earlier.length ? (
        <details className="group mt-8">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-medium text-ink-secondary hover:text-ink">
            <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            Earlier ideas <span className="font-normal tabular-nums text-ink-muted">{earlier.length}</span>
          </summary>
          <div className="mt-3">{cards(earlier)}</div>
        </details>
      ) : null}
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}
