import { WaitlistForm } from "./waitlist-form";

export function WaitlistSection() {
  return (
    <section id="waitlist" aria-labelledby="waitlist-heading" className="scroll-mt-20 border-t border-border-subtle bg-canvas-subtle">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-2 lg:gap-20 lg:py-32">
        <div>
          <h2 id="waitlist-heading" className="type-display text-[clamp(2.25rem,4.4vw,3.5rem)] text-navy-950">
            Not ready to connect a repo?
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-secondary">
            Tell us what you make and we’ll email you when your spot opens. We’re letting
            teams in a few at a time.
          </p>
        </div>
        <WaitlistForm />
      </div>
    </section>
  );
}
