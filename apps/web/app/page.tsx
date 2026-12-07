import { getPublicEnv } from "@lore/shared/env";
import { Hero } from "@/components/landing/hero";
import { SiteHeader } from "@/components/landing/site-header";
import { StyleGallery } from "@/components/landing/style-gallery";
import { WaitlistSection } from "@/components/landing/waitlist-section";
import { getPublicStyles } from "@/lib/styles";

export default async function LandingPage() {
  const env = getPublicEnv();
  const styles = await getPublicStyles();

  return (
    <>
      <SiteHeader />
      <main>
        <Hero demoVideoUrl={env.NEXT_PUBLIC_DEMO_VIDEO_URL} />
        <StyleGallery styles={styles} />
        <WaitlistSection />
      </main>
      <footer className="mx-auto max-w-6xl px-5 py-8 text-sm text-muted-foreground">
        © {new Date().getFullYear()} Lore Studio
      </footer>
    </>
  );
}
