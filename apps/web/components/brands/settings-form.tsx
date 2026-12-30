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
  voices: { id: string; name: string; vibe: string }[];
};

const selectClass = "h-11 w-full rounded-[10px] border border-border-strong bg-canvas-card px-3 text-[15px] text-ink shadow-subtle focus-visible:border-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/20";

export function SettingsForm({ brandId, initial, voices }: Props) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof SettingsInput>(k: K, v: SettingsInput[K]) => (setSaved(false), setS((x) => ({ ...x, [k]: v })));

  return (
    <form
      className="space-y-6"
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
      <Section id="business" title="Business">
        <div className="max-w-md space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={s.name} maxLength={80} required onChange={(e) => set("name", e.target.value)} />
        </div>
      </Section>

      <Section id="voice-section" title="Voice" hint="Used for every video made from now on. You can change it per video.">
        <div className="max-w-md space-y-2">
          <Label htmlFor="voice" className="sr-only">Voice</Label>
          <select id="voice" className={selectClass} value={s.voice_id ?? ""} onChange={(e) => set("voice_id", e.target.value || null)}>
            <option value="">Pick the best fit for each video</option>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}: {v.vibe}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section id="schedule" title="Usual posting time" hint="Filled in for you when you put a video on the calendar. You can change it per video.">
        <div className="grid max-w-md gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="time">Time</Label>
            <Input id="time" type="time" value={s.post_time} onChange={(e) => set("post_time", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tz">Time zone</Label>
            <Input id="tz" value={s.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="Europe/Berlin" />
          </div>
        </div>
      </Section>

      <Section id="posting" title="Instagram">
        <Toggle checked={s.post_trial} onChange={(v) => set("post_trial", v)} label="Post Instagram videos as trial reels" hint="Shown to people who do not follow you yet. You decide later what to share with followers." />
      </Section>

      <div className="material-bar sticky bottom-20 z-10 flex items-center gap-3 rounded-2xl border border-border px-4 py-3 shadow-elevated md:bottom-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        <span aria-live="polite" className="text-sm text-ink-secondary">
          {error ? <span role="alert" className="text-risk-caution">{error}</span> : saved ? "Saved." : null}
        </span>
      </div>
    </form>
  );
}

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <h2 id={`${id}-heading`} className="text-[15px] font-semibold text-ink">
        {title}
      </h2>
      {hint ? <p className="mt-1 max-w-2xl text-sm text-ink-secondary">{hint}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6">
      <span>
        <span className="font-medium text-ink">{label}</span>
        <span className="mt-0.5 block text-sm text-ink-secondary">{hint}</span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-border-strong transition-colors duration-200 peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow-subtle transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
