import { notFound } from "next/navigation";
import { CONTENT_KIND_LABELS, type GroupStats, type PostStats } from "@lore/shared";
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

  if (!reports.length) {
    return (
      <p className="rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
        The first report is made on the 2nd of the month after your first post. It has the numbers (views, followers, your best hooks) and what to make next.
      </p>
    );
  }
  return (
    <div className="space-y-12">
      {reports.map((r) => (
        <Report key={r.period} report={r} />
      ))}
    </div>
  );
}

function Report({ report }: { report: ReportView }) {
  const { stats, narrative } = report;
  const followerChange = stats.followers_start !== null && stats.followers_end !== null ? stats.followers_end - stats.followers_start : null;

  return (
    <section aria-label={monthLabel(report.period)} className="space-y-6">
      <h2 className="text-3xl font-black">{monthLabel(report.period)}</h2>
      {stats.dry_run_posts > 0 ? (
        <p className="rounded-lg border-2 border-input bg-card px-4 py-3 text-sm">
          {stats.dry_run_posts} {stats.dry_run_posts === 1 ? "video was" : "videos were"} a dry run: nothing was posted, so none of the numbers below include {stats.dry_run_posts === 1 ? "it" : "them"}.
        </p>
      ) : null}

      {narrative ? <p className="text-xl font-bold leading-snug">{narrative.headline}</p> : stats.posted > 0 ? <p className="text-sm text-muted-foreground">The numbers are in; the written reading did not work. It is made again at the next sync.</p> : null}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Posted" value={`${stats.posted} of ${stats.planned}`} />
        <Stat label="Views" value={number(stats.views)} />
        <Stat label="Likes, saves, shares" value={`${number(stats.likes)} · ${number(stats.saves)} · ${number(stats.shares)}`} />
        <Stat label="Followers" value={followerChange === null ? "Not tracked" : `${followerChange >= 0 ? "+" : ""}${number(followerChange)}`} />
      </dl>

      {stats.top_posts.length ? (
        <Block title="Best videos and their hooks">
          <ol className="space-y-3">
            {stats.top_posts.map((p) => (
              <PostLine key={p.item_id} post={p} />
            ))}
          </ol>
        </Block>
      ) : null}

      {narrative ? (
        <div className="grid gap-6 sm:grid-cols-2">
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

      <div className="grid gap-6 sm:grid-cols-2">
        <Groups title="By kind of video" groups={stats.by_kind} label={(k) => CONTENT_KIND_LABELS[k as keyof typeof CONTENT_KIND_LABELS] ?? k} />
        <Groups title="By hook style" groups={stats.by_hook_formula} label={(k) => k} />
      </div>

      {narrative ? (
        <Block title="Make next">
          <ul className="space-y-3">
            {narrative.next.map((n) => (
              <li key={n.idea}>
                <span className="text-sm font-semibold text-muted-foreground">{CONTENT_KIND_LABELS[n.kind]}</span>
                <p>{n.idea}</p>
                <p className="text-sm text-muted-foreground">Hook angle: {n.hook_angle}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">These feed the next calendar you plan.</p>
        </Block>
      ) : null}
    </section>
  );
}

function PostLine({ post }: { post: PostStats }) {
  return (
    <li>
      <p className="font-semibold">
        {post.title} <span className="font-normal text-muted-foreground">· {number(post.views)} views</span>
      </p>
      {post.hook_spoken ? <p className="text-sm text-muted-foreground">“{post.hook_spoken}”</p> : null}
    </li>
  );
}

function Groups({ title, groups, label }: { title: string; groups: GroupStats[]; label: (key: string) => string }) {
  if (!groups.length) return null;
  return (
    <Block title={title}>
      <ul className="space-y-1 text-sm">
        {groups.map((g) => (
          <li key={g.key} className="flex justify-between gap-4">
            <span>{label(g.key)}</span>
            <span className="text-muted-foreground">
              {g.posts} {g.posts === 1 ? "video" : "videos"} · {number(g.avg_views)} avg views
            </span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border-2 border-input bg-card p-4">
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="mt-1 text-xl font-black">{value}</dd>
  </div>
);

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{title}</h3>
    {children}
  </div>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-1 pl-5">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);
