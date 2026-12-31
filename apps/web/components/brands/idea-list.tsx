"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { splitIdeas, type BrandItem } from "@lore/shared";
import { approveOne, rejectOne, saveOne, undoDecision } from "@/app/app/(shell)/brands/[id]/ideas/actions";
import type { ActionResult } from "@/lib/action-helpers";
import { IdeaCard } from "./idea-card";
import { NoticeBar, noticeActionClass, type Notice } from "./notice-bar";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const unreachable = (): ActionResult => ({ ok: false, error: "We could not reach the server. Check your connection and try again." });

/** Where a card is on this page. `gone`: approved or rejected. */
type Place = "idea" | "saved" | "gone";

type Props = {
  brandId: string;
  /** The ideas to decide on and the ones saved for later. */
  ideas: readonly BrandItem[];
  /** Shown when no idea is left to decide on. */
  empty: React.ReactNode;
};

/** The ideas nobody has decided on, and under them the ones saved for later. A decision moves the card at once; if saving it fails, the card comes back with why. */
export function IdeaList({ brandId, ideas, empty }: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  // What was just decided here, ahead of what the server says.
  const [moved, setMoved] = useState<Readonly<Record<string, Place>>>({});
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [notice, setNotice] = useState<Notice | null>(null);

  const placeOf = (item: BrandItem): Place => moved[item.id] ?? (item.status === "saved" ? "saved" : "idea");
  const move = (id: string, to: Place) => setMoved((m) => ({ ...m, [id]: to }));

  const decide = async (item: BrandItem, to: Place, save: () => Promise<ActionResult>, done: Notice) => {
    const from = placeOf(item);
    setErrors(({ [item.id]: _old, ...rest }) => rest);
    move(item.id, to);
    setNotice(done);
    const result = await save().catch(unreachable);
    if (result.ok) return router.refresh();
    move(item.id, from);
    setNotice(null);
    setErrors((e) => ({ ...e, [item.id]: result.error }));
  };

  const approve = (item: BrandItem, founderNote?: string) =>
    decide(item, "gone", () => approveOne(brandId, item.id, founderNote), {
      id: `approved-${item.id}`,
      text: item.purpose === "spec_ad" ? "Approved. It is ready to generate." : "Approved. Its script is being written.",
      action: (
        <Link href={`/app/brands/${brandId}/generate`} className={noticeActionClass}>
          Open Video generation
        </Link>
      ),
    });

  const undo = async (item: BrandItem, to: "idea" | "saved") => {
    const result = await undoDecision(brandId, item.id, to === "saved").catch(unreachable);
    if (!result.ok) return setNotice({ id: `undo-failed-${item.id}`, text: result.error });
    move(item.id, to);
    setNotice(null);
    router.refresh();
  };

  const undoButton = (item: BrandItem, to: "idea" | "saved") => (
    <button type="button" onClick={() => void undo(item, to)} className={noticeActionClass}>
      Undo
    </button>
  );

  const reject = (item: BrandItem) =>
    decide(item, "gone", () => rejectOne(brandId, item.id), {
      id: `rejected-${item.id}`,
      text: `Rejected “${item.title}”.`,
      action: undoButton(item, placeOf(item) === "saved" ? "saved" : "idea"),
    });

  const saveForLater = (item: BrandItem, founderNote?: string) =>
    decide(item, "saved", () => saveOne(brandId, item.id, founderNote), {
      id: `saved-${item.id}`,
      text: "Saved for later. You can find it under your ideas.",
      action: undoButton(item, "idea"),
    });

  const { now, earlier } = splitIdeas(ideas.filter((i) => placeOf(i) === "idea"));
  const saved = ideas.filter((i) => placeOf(i) === "saved");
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
            <IdeaCard
              item={item}
              busy={placeOf(item) === "gone"}
              error={errors[item.id] ?? null}
              onApprove={(note) => void approve(item, note)}
              onReject={() => void reject(item)}
              onSave={placeOf(item) === "saved" ? undefined : (note) => void saveForLater(item, note)}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );

  return (
    <>
      {now.length ? cards(now) : empty}
      {saved.length || earlier.length ? (
        <div className="mt-8 space-y-2">
          {saved.length ? (
            <Dropdown title="Saved for later" count={saved.length}>
              {cards(saved)}
            </Dropdown>
          ) : null}
          {earlier.length ? (
            <Dropdown title="Earlier ideas" count={earlier.length}>
              {cards(earlier)}
            </Dropdown>
          ) : null}
        </div>
      ) : null}
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}

function Dropdown({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-medium text-ink-secondary hover:text-ink">
        <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        {title} <span className="font-normal tabular-nums text-ink-muted">{count}</span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
