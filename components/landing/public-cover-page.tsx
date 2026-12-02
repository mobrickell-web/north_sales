"use client";

import Image from "next/image";

import {
  ScheduleAppointmentProvider,
  useScheduleAppointment,
} from "@/components/schedule/schedule-provider";
import { HeroSection } from "@/components/landing/hero-section";
import { PublicPillarsSection } from "@/components/landing/public-pillars-section";
import { PublicOpportunitiesSection } from "@/components/landing/public-opportunities-section";
import { PublicAdvantageSection } from "@/components/landing/public-advantage-section";
import { PublicCommunitySection } from "@/components/landing/public-community-section";
import { PublicIndustrySection } from "@/components/landing/public-industry-section";
import { PublicAccessSection } from "@/components/landing/public-access-section";
import { PublicScheduleSection } from "@/components/landing/public-schedule-section";
import { PublicFooterSection } from "@/components/landing/public-footer-section";
import { siteConfig } from "@/config/site";

function PublicCoverContent() {
  const { openSchedule } = useScheduleAppointment();

  return (
    <div className="flex min-h-screen flex-col bg-[#020B1E] text-white">
      {/* Same 1600px column and px-5 / sm:px-8 inset as the hero below, so the
          logo and the hero copy share one left edge. */}
      <header className="sticky top-0 z-50 w-full bg-primary shadow-md">
        <div className="mx-auto flex min-h-[80px] w-full max-w-[1600px] items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8 xl:h-[110px]">
          <Image
            src="/logo/Group%20151.svg"
            alt={siteConfig.name}
            width={345}
            height={116}
            priority
            className="h-auto w-[170px] shrink-0 sm:w-[210px] lg:w-[270px]"
          />
          <button
            type="button"
            onClick={openSchedule}
            className="flex h-[44px] shrink-0 cursor-pointer flex-col items-center justify-center gap-[1px] bg-gold px-3 text-center font-secondary text-[9px] font-bold uppercase leading-[1.15] text-primary transition-colors hover:bg-gold/90 sm:px-6 sm:text-[11px] xl:h-[58px] xl:w-[225px] xl:gap-[2px] xl:p-[10px_24px] xl:text-[16px] xl:leading-[1.2]"
          >
            <span className="w-full text-center leading-none">
              {siteConfig.cta.labelLines[0]}
            </span>
            <span className="w-full text-center leading-none">
              {siteConfig.cta.labelLines[1]}
            </span>
          </button>
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col">
        <HeroSection hideSecondaryCta />
        <PublicPillarsSection />
        <PublicOpportunitiesSection />
        <PublicAdvantageSection />
        <PublicCommunitySection />
        <PublicIndustrySection />
        <PublicAccessSection />
        <PublicScheduleSection />
      </main>
      <PublicFooterSection />
    </div>
  );
}

export function PublicCoverPage() {
  return (
    <ScheduleAppointmentProvider>
      <PublicCoverContent />
    </ScheduleAppointmentProvider>
  );
}
