"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSettings, type SettingsInput } from "@/app/app/(shell)/brands/[id]/settings/actions";

type Props = {
  brandId: string;
  initial: SettingsInput;
  styles: { id: string; name: string; creator: string }[];
  voices: { id: string; name: string; vibe: string }[];
  maxPerWeek: number;
  hasAccount: boolean;
};

const selectClass = "h-12 w-full rounded-md border-2 border-input bg-card px-4 text-base";

export function SettingsForm({ brandId, initial, styles, voices, maxPerWeek, hasAccount }: Props) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof SettingsInput>(k: K, v: SettingsInput[K]) => (setSaved(false), setS((x) => ({ ...x, [k]: v })));

  return (
    <form
      className="max-w-xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const r = await saveSettings(brandId, s);
          if (r.ok) {
            setSaved(true);
            router.refresh();
          } else setError(r.error);
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" value={s.name} maxLength={80} required onChange={(e) => set("name", e.target.value)} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="style">Style</Label>
        <select id="style" className={selectClass} value={s.style_id ?? ""} onChange={(e) => set("style_id", e.target.value || null)}>
          <option value="">Pick a style…</option>
          {styles.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.creator}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted-foreground">Needed before videos can be made. Used for every video made from now on.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="voice">Voice</Label>
        <select id="voice" className={selectClass} value={s.voice_id ?? ""} onChange={(e) => set("voice_id", e.target.value || null)}>
          <option value="">Pick the best fit for each video</option>
          {voices.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}: {v.vibe}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Schedule</legend>
        <div className="space-y-2">
          <Label htmlFor="ppw">Posts a week</Label>
          <Input id="ppw" type="number" min={1} max={maxPerWeek} value={s.posts_per_week} onChange={(e) => set("posts_per_week", Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="time">Time</Label>
          <Input id="time" type="time" value={s.post_time} onChange={(e) => set("post_time", e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tz">Time zone</Label>
          <Input id="tz" value={s.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="Europe/Berlin" />
        </div>
        <p className="text-sm text-muted-foreground sm:col-span-3">Applies to the next calendar you plan. Ideas already on the calendar keep their day.</p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold">Posting</legend>
        <Toggle checked={s.auto_post} disabled={!hasAccount} onChange={(v) => set("auto_post", v)} label="Post approved videos on their day" hint={hasAccount ? "Off: approved videos wait until you turn this on." : "Connect an account first."} />
        <Toggle checked={s.post_trial} onChange={(v) => set("post_trial", v)} label="Post as trial reels" hint="Shown to people who do not follow you yet. You decide later what to share with followers." />
        <Toggle checked={s.hold_flagged} onChange={(v) => set("hold_flagged", v)} label="Hold videos the quality check flagged" hint="They wait in the queue for you to look at, instead of posting themselves." />
      </fieldset>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="submit" variant="brand" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        {saved ? <span className="text-sm text-muted-foreground">Saved.</span> : null}
      </div>
    </form>
  );
}

function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" className="mt-1 size-5" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-semibold">{label}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
