import { Button } from "@/components/ui/button";
import { LoopingVideo } from "@/components/looping-video";

export function Hero({ demoVideoUrl }: { demoVideoUrl?: string }) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:pb-24 lg:pt-12">
      <div>
        <h1 className="text-balance text-5xl font-black leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
          Idea in. Five hook-tested reels out.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
          Lore Studio turns a video idea into a vertical animated story short, with five hook
          variants, an AI voice, sound, and one-click posting as Instagram trial reels. Nothing to
          install.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="brand">
            <a href="#waitlist">Get early access</a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#styles">See the styles</a>
          </Button>
        </div>
      </div>

      {/* 9:16 demo slot. Set NEXT_PUBLIC_DEMO_VIDEO_URL to fill it. */}
      <div className="mx-auto w-full max-w-[300px] lg:max-w-[340px]">
        <div className="aspect-[9/16] overflow-hidden rounded-[2rem] border-4 border-foreground bg-foreground shadow-[10px_10px_0_0_var(--brand)]">
          {demoVideoUrl ? (
            <LoopingVideo src={demoVideoUrl} label="Lore Studio demo reel" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-background/70">
              <span className="text-5xl font-black text-brand">9:16</span>
              <span className="text-sm">Looping demo goes here</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
