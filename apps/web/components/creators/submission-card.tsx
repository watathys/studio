import type { SubmissionView } from "@/lib/creators/data";
import { LoopingVideo } from "@/components/looping-video";
import { CheckList } from "./check-list";
import { Card } from "./form-bits";
import { SubmissionBadge } from "./status-badge";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";

/** One uploaded version: where it is, what the checks found, what the reviewer said, and the sample frames. */
export function SubmissionCard({ s }: { s: SubmissionView }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-black">Version {s.version}</h3>
        <SubmissionBadge status={s.status} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Uploaded {when(s.created_at)}</p>

      {s.error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
          {s.error}
        </p>
      ) : null}
      {s.review_note ? (
        <p className="mt-3 rounded-md bg-secondary p-3 text-sm">
          <span className="font-bold">From the reviewer: </span>
          {s.review_note}
        </p>
      ) : null}

      <div className="mt-4">
        <CheckList checks={s.checks} />
      </div>

      {s.stills.length || s.previewUrl ? (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {s.previewUrl ? (
            <li className="aspect-[9/16] overflow-hidden rounded-md border-2 border-foreground">
              <LoopingVideo src={s.previewUrl} label={`Version ${s.version} preview`} />
            </li>
          ) : null}
          {s.stills.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <li key={url} className="aspect-[9/16] overflow-hidden rounded-md border-2 border-border bg-secondary">
              <img src={url} alt={`Version ${s.version} sample frame ${i + 1}`} className="size-full object-cover" loading="lazy" />
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
