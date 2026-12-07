import { WaitlistForm } from "./waitlist-form";

export function WaitlistSection() {
  return (
    <section id="waitlist" className="bg-foreground text-background">
      <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div>
          <h2 className="text-balance text-4xl font-black leading-none tracking-tight sm:text-6xl">
            Be first in.
          </h2>
          <p className="mt-4 max-w-md text-lg text-background/70">
            Tell us the story you’d make. We’re letting people in a few at a time.
          </p>
        </div>
        <WaitlistForm />
      </div>
    </section>
  );
}
