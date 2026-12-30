const BAR = "rounded bg-border-subtle";

/** The shape of a page, shown the moment a tab is clicked. */
export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className={`${BAR} h-10 w-56`} />
        <div className={`${BAR} mt-4 h-4 w-full max-w-md`} />
        <div className="mt-10 space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-border bg-canvas-card p-6 shadow-subtle">
              <div className={`${BAR} h-5 w-2/5`} />
              <div className={`${BAR} h-3 w-full`} />
              <div className={`${BAR} h-3 w-4/5`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
