"use client";

import { useEffect, useState } from "react";
import type { CreatorInfo } from "@lore/brand";
import type { PostOptions, TiktokPrivacy } from "@lore/shared";
import { tiktokChoices } from "@/app/app/(shell)/brands/[id]/calendar/actions";

const PRIVACY_LABEL: Record<TiktokPrivacy, string> = {
  PUBLIC_TO_EVERYONE: "Everyone",
  MUTUAL_FOLLOW_FRIENDS: "Friends",
  FOLLOWER_OF_CREATOR: "Followers",
  SELF_ONLY: "Only you",
};
const MUSIC_URL = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en";
const BRANDED_URL = "https://www.tiktok.com/legal/page/global/bc-policy/en";

type Props = { brandId: string; value: PostOptions; onChange: (value: PostOptions) => void };

/** What TikTok wants its users to decide themselves for every post. Nothing is chosen for them, by TikTok's rules. */
export function TiktokOptions({ brandId, value, onChange }: Props) {
  const [info, setInfo] = useState<CreatorInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    tiktokChoices(brandId)
      .then((r) => {
        if (!isCurrent) return;
        if (r.ok) setInfo(r.info);
        else setError(r.error);
      })
      .catch(() => isCurrent && setError("We could not reach the server. Untick TikTok and tick it again."));
    return () => {
      isCurrent = false;
    };
  }, [brandId]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-risk-caution">
        {error}
      </p>
    );
  }
  if (!info) return <div role="status" aria-label="Asking TikTok what this account can do" className="h-24 rounded-lg bg-border-subtle motion-safe:animate-pulse" />;

  const set = (patch: PostOptions) => onChange({ ...value, ...patch });
  const isOffered = value.privacy !== undefined && info.privacyOptions.includes(value.privacy);

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-secondary">
        Posting to TikTok as <span className="font-semibold text-ink">@{info.handle}</span>
      </p>
      <label className="block space-y-1.5">
        <span className="font-semibold text-ink">Who can see it</span>
        <select
          value={isOffered ? value.privacy : ""}
          onChange={(e) => set({ privacy: (e.target.value || undefined) as TiktokPrivacy | undefined })}
          className="h-11 w-full rounded-[10px] border border-border-strong bg-canvas-card px-3 text-base text-ink"
        >
          <option value="" disabled>
            Choose
          </option>
          {info.privacyOptions.map((p) => (
            <option key={p} value={p} disabled={p === "SELF_ONLY" && Boolean(value.paid_partnership)}>
              {PRIVACY_LABEL[p]}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="font-semibold text-ink">People can</legend>
        <Check label="Comment" checked={value.allow_comments} disabled={info.commentsOff} onChange={(allow_comments) => set({ allow_comments })} />
        <Check label="Duet" checked={value.allow_duet} disabled={info.duetOff} onChange={(allow_duet) => set({ allow_duet })} />
        <Check label="Stitch" checked={value.allow_stitch} disabled={info.stitchOff} onChange={(allow_stitch) => set({ allow_stitch })} />
      </fieldset>
      <fieldset>
        <legend className="font-semibold text-ink">Does it promote something?</legend>
        <Check label="My own business" hint="TikTok labels it “Promotional content”." checked={value.own_brand} onChange={(own_brand) => set({ own_brand })} />
        <Check label="Another brand, in a paid partnership" hint="TikTok labels it “Paid partnership”." checked={value.paid_partnership} disabled={value.privacy === "SELF_ONLY"} onChange={(paid_partnership) => set({ paid_partnership })} />
      </fieldset>
      <p className="text-[13px] text-ink-secondary">
        By posting, you agree to TikTok’s{" "}
        {value.paid_partnership ? (
          <>
            <Legal href={BRANDED_URL}>Branded Content Policy</Legal> and{" "}
          </>
        ) : null}
        <Legal href={MUSIC_URL}>Music Usage Confirmation</Legal>.
      </p>
    </div>
  );
}

function Legal({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {children}
    </a>
  );
}

type CheckProps = { label: string; hint?: string; checked: boolean | undefined; disabled?: boolean; onChange: (checked: boolean) => void };

function Check({ label, hint, checked, disabled = false, onChange }: CheckProps) {
  return (
    <label className={`flex min-h-11 items-center gap-3 ${disabled ? "text-ink-faint" : "cursor-pointer text-ink"}`}>
      <input type="checkbox" checked={checked === true && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-[var(--accent)]" />
      <span>
        {label}
        {hint ? <span className="block text-[13px] text-ink-secondary">{hint}</span> : null}
      </span>
    </label>
  );
}
