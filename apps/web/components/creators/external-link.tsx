import { safeHref } from "@/lib/creators/links";

/** A link to someone else's site: http(s) only, opened without handing over the referrer. */
export function ExternalLink({ href, children }: { href: string | null | undefined; children?: React.ReactNode }) {
  const safe = safeHref(href);
  if (!safe) return <span className="text-muted-foreground">{children ?? href ?? "-"}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-semibold underline underline-offset-4">
      {children ?? safe}
    </a>
  );
}
