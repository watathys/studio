import { Enter } from "@/components/landing/enter";
import { HeroHeadline } from "@/components/landing/hero-headline";
import { HeroScene } from "@/components/landing/hero-scene";
import { SourceBox } from "@/components/landing/source-box";

// A real story video we made for Junbi, a study app; NEXT_PUBLIC_DEMO_VIDEO_URL replaces it.
const FALLBACK_REEL = "/landing/junbi-story.mp4";
const FALLBACK_POSTER = "/landing/junbi-story.jpg";

export function Hero({ demoVideoUrl }: { demoVideoUrl?: string }) {
  return (
    <section id="start" aria-labelledby="hero-heading" className="relative isolate scroll-mt-24 overflow-x-clip">
      <div className="aurora -z-10" aria-hidden />
      <div className="dot-grid -z-10" aria-hidden />
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 pb-16 pt-14 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.1fr_1fr] lg:gap-4 lg:pb-12 lg:pt-4">
        <div className="relative z-10">
          <HeroHeadline />
          <Enter delay={0.55}>
            <p className="mt-7 max-w-[33rem] text-lg leading-relaxed text-ink-secondary sm:text-xl">
              Lore Studio writes and animates short stories for people who are scrolling, not shopping. Near the
              end, your product gets one quick mention. Nothing posts until you approve it.
            </p>
          </Enter>
          <Enter delay={0.65} className="mt-9">
            <SourceBox />
          </Enter>
        </div>
        <HeroScene videoUrl={demoVideoUrl ?? FALLBACK_REEL} posterUrl={FALLBACK_POSTER} />
      </div>
    </section>
  );
}
