"use client";

import { useRef } from "react";
import { ScheduleAppointmentProvider } from "@/components/schedule/schedule-provider";
import { HeroSection } from "@/components/landing/hero-section";
import { PublicSiteHeader } from "@/components/landing/public-site-header";
import { PublicPillarsSection } from "@/components/landing/public-pillars-section";
import { PublicOpportunitiesSection } from "@/components/landing/public-opportunities-section";
import { PublicAdvantageSection } from "@/components/landing/public-advantage-section";
import { PublicCommunitySection } from "@/components/landing/public-community-section";
import { PublicIndustrySection } from "@/components/landing/public-industry-section";
import { PublicAccessSection } from "@/components/landing/public-access-section";
import {
  PublicScheduleSection,
  type PublicReviewFormHandle,
} from "@/components/landing/public-schedule-section";
import { PublicFooterSection } from "@/components/landing/public-footer-section";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { PublicPolicyDialogProvider } from "@/components/legal/public-policy-dialog";
import { siteConfig } from "@/config/site";

function PublicCoverContent() {
  const reviewFormRef = useRef<PublicReviewFormHandle>(null);

  return (
    <div className="flex min-h-screen flex-col bg-[#020B1E] text-white">
      <PublicSiteHeader />

      <main id="main" className="flex flex-1 flex-col">
        <HeroSection
          hideSecondaryCta
          showLoginCta
          bodyOverride={siteConfig.publicCover.hero.body}
          bodyEmphasis={siteConfig.publicCover.hero.emphasis}
          primaryCtaLabel={siteConfig.publicCover.hero.ctaLabel}
        />
        <PublicPillarsSection sectionNumber={2} />
        <PublicOpportunitiesSection
          sectionNumber={3}
          onOpenReviewForm={() => reviewFormRef.current?.open()}
        />
        <PublicAdvantageSection sectionNumber={4} />
        <PublicCommunitySection sectionNumber={5} />
        <PublicIndustrySection sectionNumber={6} />
        <PublicAccessSection sectionNumber={7} />
        <PublicScheduleSection
          sectionNumber={8}
          reviewFormRef={reviewFormRef}
        />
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
