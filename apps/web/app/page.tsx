import { getPublicEnv } from "@lore/shared/env";
import { ClosingCta } from "@/components/landing/closing-cta";
import { Filmstrip } from "@/components/landing/filmstrip";
import { ForceLight } from "@/components/landing/force-light";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { OneLine } from "@/components/landing/one-line";
import { SiteHeader } from "@/components/landing/site-header";
import { StyleGallery } from "@/components/landing/style-gallery";
import { WaitlistSection } from "@/components/landing/waitlist-section";
import { getPublicStyles } from "@/lib/styles";

export default async function LandingPage() {
  const env = getPublicEnv();
  const styles = await getPublicStyles();

  return (
    <>
      <ForceLight />
      <SiteHeader />
      <main>
        <Hero demoVideoUrl={env.NEXT_PUBLIC_DEMO_VIDEO_URL} />
        <Filmstrip />
        <OneLine />
        <HowItWorks />
        <StyleGallery styles={styles} />
        <ClosingCta />
        <WaitlistSection />
      </main>
      <footer className="border-t border-border-subtle">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-8 text-sm text-ink-muted">
          <span className="font-serif text-base text-ink">Lore Studio</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </>
  );
}
