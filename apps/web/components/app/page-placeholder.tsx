export function PagePlaceholder({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-4xl font-medium leading-none tracking-tight text-navy-950 sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 text-ink-muted">{description}</p>
      <div className="mt-8 rounded-card border-2 border-dashed border-border-strong bg-canvas-card p-8 text-ink-muted">
        {children ?? "Nothing here yet."}
      </div>
    </div>
  );
}
