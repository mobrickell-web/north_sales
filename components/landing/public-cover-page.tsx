"use client";

import { ScheduleAppointmentProvider } from "@/components/schedule/schedule-provider";
import { HeroSection } from "@/components/landing/hero-section";
import { PublicSiteHeader } from "@/components/landing/public-site-header";
import { PublicPillarsSection } from "@/components/landing/public-pillars-section";
import { PublicOpportunitiesSection } from "@/components/landing/public-opportunities-section";
import { PublicAdvantageSection } from "@/components/landing/public-advantage-section";
import { PublicCommunitySection } from "@/components/landing/public-community-section";
import { PublicIndustrySection } from "@/components/landing/public-industry-section";
import { PublicAccessSection } from "@/components/landing/public-access-section";
import { PublicScheduleSection } from "@/components/landing/public-schedule-section";
import { PublicFaqSection } from "@/components/landing/public-faq-section";
import { PublicFooterSection } from "@/components/landing/public-footer-section";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { PublicPolicyDialogProvider } from "@/components/legal/public-policy-dialog";
import { siteConfig } from "@/config/site";

function PublicCoverContent() {
  return (
    <div className="flex min-h-screen flex-col bg-[#020B1E] text-white">
      <PublicSiteHeader />

      <main
        id="main"
        className="flex flex-1 flex-col [&>section]:scroll-mt-28 xl:[&>section]:scroll-mt-32"
      >
        <HeroSection
          hideSecondaryCta
          titleLines={siteConfig.publicCover.hero.titleLines}
          bodyOverride={siteConfig.publicCover.hero.body}
          bodyEmphasis={siteConfig.publicCover.hero.emphasis}
          primaryCtaLabel={siteConfig.publicCover.hero.ctaLabel}
        />
        <PublicPillarsSection sectionNumber={2} />
        <PublicOpportunitiesSection sectionNumber={3} />
        <PublicAdvantageSection sectionNumber={4} />
        <PublicCommunitySection sectionNumber={5} />
        <PublicIndustrySection sectionNumber={6} />
        <PublicAccessSection sectionNumber={7} />
        <PublicFaqSection sectionNumber={8} />
        <PublicScheduleSection sectionNumber={9} />
      </main>
      <PublicFooterSection />
      <ScrollToTop />
    </div>
  );
}

export function PublicCoverPage() {
  return (
    <ScheduleAppointmentProvider introductoryCall>
      <PublicPolicyDialogProvider>
        <PublicCoverContent />
      </PublicPolicyDialogProvider>
    </ScheduleAppointmentProvider>
  );
}
