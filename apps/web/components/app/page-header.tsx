type Props = { title: string; description?: React.ReactNode; actions?: React.ReactNode };

/** Every app page opens the same way: a serif title, one line on what the page is for, and its main actions. */
export function PageHeader({ title, description, actions }: Props) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="type-display text-[clamp(2rem,3.6vw,2.75rem)] text-navy-950">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-secondary">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-start gap-2">{actions}</div> : null}
    </header>
  );
}

/** A plain surface for one block of content. */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6 ${className}`}>{children}</section>;
}

/** What a page shows before there is anything on it: what will appear here, and how to get it. */
export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-canvas-card/50 px-6 py-10 text-center sm:px-10">
      <p className="text-base font-semibold text-ink">{title}</p>
      <div className="mx-auto mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-secondary">{children}</div>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
