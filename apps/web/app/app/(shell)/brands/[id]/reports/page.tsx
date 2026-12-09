import { notFound } from "next/navigation";
import { CONTENT_KIND_LABELS, type GroupStats, type PostStats } from "@lore/shared";
import { EmptyState, PageHeader, Panel } from "@/components/app/page-header";
import { monthLabel, number } from "@/components/brands/format";
import { loadBrandFor } from "@/lib/brands/context";
import { loadReports, type ReportView } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Reports · Lore Studio" };

export default async function ReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const reports = await loadReports(supabase, brand.id);

  const header = <PageHeader title="Reports" description="Once a month: how the posts did, which hooks worked, and what to make next." />;

  if (!reports.length) {
    return (
      <>
        {header}
        <EmptyState title="Your first report is on its way">
          It is made on the 2nd of the month after your first post: views, followers, your best hooks, and what to make next.
        </EmptyState>
      </>
    );
  }
  return (
    <>
      {header}
      <div className="space-y-16">
        {reports.map((r) => (
          <Report key={r.period} report={r} />
        ))}
      </div>
    </>
  );
}

function Report({ report }: { report: ReportView }) {
  const { stats, narrative } = report;
  const followerChange = stats.followers_start !== null && stats.followers_end !== null ? stats.followers_end - stats.followers_start : null;

  return (
    <section aria-label={monthLabel(report.period)} className="space-y-6">
      <h2 className="text-[15px] font-semibold text-ink-muted">{monthLabel(report.period)}</h2>
      {stats.dry_run_posts > 0 ? (
        <p className="rounded-2xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
          {stats.dry_run_posts} {stats.dry_run_posts === 1 ? "video was" : "videos were"} a dry run: nothing was posted, so none of the numbers below include {stats.dry_run_posts === 1 ? "it" : "them"}.
        </p>
      ) : null}

      {narrative ? <p className="max-w-[32ch] font-serif text-[clamp(1.6rem,3vw,2.25rem)] leading-[1.15] tracking-[-0.02em] text-navy-950">{narrative.headline}</p> : stats.posted > 0 ? <p className="text-sm text-ink-secondary">The numbers are in; the written reading did not work. It is made again at the next sync.</p> : null}

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Posted" value={`${stats.posted} of ${stats.planned}`} />
        <Stat label="Views" value={number(stats.views)} />
        <Stat label="Likes" value={number(stats.likes)} hint={`${number(stats.saves)} saves · ${number(stats.shares)} shares`} />
        <Stat label="Followers" value={followerChange === null ? "Not tracked" : `${followerChange >= 0 ? "+" : ""}${number(followerChange)}`} hint={stats.followers_end !== null ? `${number(stats.followers_end)} now` : undefined} />
      </dl>

      {stats.top_posts.length ? (
        <Block title="Best videos and their hooks">
          <ol className="divide-y divide-border-subtle">
            {stats.top_posts.map((p) => (
              <PostLine key={p.item_id} post={p} />
            ))}
          </ol>
        </Block>
      ) : null}

      {narrative ? (
        <div className="grid gap-6 xl:grid-cols-3">
          <Block title="What worked">
            <Bullets items={narrative.what_worked} />
          </Block>
          {narrative.what_didnt.length ? (
            <Block title="What did not">
              <Bullets items={narrative.what_didnt} />
            </Block>
          ) : null}
          {narrative.hook_lessons.length ? (
            <Block title="About the hooks">
              <Bullets items={narrative.hook_lessons} />
            </Block>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Groups title="By kind of video" groups={stats.by_kind} label={(k) => CONTENT_KIND_LABELS[k as keyof typeof CONTENT_KIND_LABELS] ?? k} />
        <Groups title="By hook style" groups={stats.by_hook_formula} label={(k) => k} />
      </div>

      {narrative ? (
        <Block title="Make next">
          <ul className="space-y-3">
            {narrative.next.map((n) => (
              <li key={n.idea} className="rounded-xl bg-canvas-subtle p-4">
                <span className="text-[12px] font-medium text-accent">{CONTENT_KIND_LABELS[n.kind]}</span>
                <p className="mt-1 text-[15px] text-ink">{n.idea}</p>
                <p className="mt-1 text-sm text-ink-secondary">Hook angle: {n.hook_angle}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-secondary">These feed the next calendar you plan.</p>
        </Block>
      ) : null}
    </section>
  );
}

function PostLine({ post }: { post: PostStats }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="font-medium text-ink">{post.title}</p>
        {post.hook_spoken ? <p className="mt-0.5 text-sm text-ink-secondary">“{post.hook_spoken}”</p> : null}
      </div>
      <span className="shrink-0 font-serif text-xl tabular-nums text-navy-950">
        {number(post.views)} <span className="font-sans text-[12px] text-ink-muted">views</span>
      </span>
    </li>
  );
}

/** Average views per group as bars, longest first, so the winner reads at a glance. */
function Groups({ title, groups, label }: { title: string; groups: GroupStats[]; label: (key: string) => string }) {
  if (!groups.length) return null;
  const sorted = [...groups].sort((x, y) => y.avg_views - x.avg_views);
  const max = Math.max(1, ...sorted.map((g) => g.avg_views));
  return (
    <Block title={title}>
      <ul className="space-y-3">
        {sorted.map((g, i) => (
          <li key={g.key}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="text-ink">{label(g.key)}</span>
              <span className="tabular-nums text-ink-secondary">
                {number(g.avg_views)} avg · {g.posts} {g.posts === 1 ? "video" : "videos"}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-subtle">
              <span className={`block h-full rounded-full ${i === 0 ? "bg-accent" : "bg-ink-faint/60"}`} style={{ width: `${Math.max(4, (g.avg_views / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Block>
  );
}

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="rounded-2xl border border-border bg-canvas-card p-4 shadow-subtle sm:p-5">
    <dt className="text-[13px] text-ink-muted">{label}</dt>
    <dd className="mt-1 font-serif text-2xl tabular-nums tracking-[-0.01em] text-navy-950 sm:text-3xl">{value}</dd>
    {hint ? <dd className="mt-0.5 text-[12px] tabular-nums text-ink-faint">{hint}</dd> : null}
  </div>
);

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Panel>
    <h3 className="mb-4 text-[15px] font-semibold text-ink">{title}</h3>
    {children}
  </Panel>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="space-y-2 text-[15px] leading-relaxed text-ink">
    {items.map((i) => (
      <li key={i} className="flex gap-2.5">
        <span className="mt-2.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden />
        {i}
      </li>
    ))}
  </ul>
);
