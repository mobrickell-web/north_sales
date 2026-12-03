"use client";

import Image from "next/image";
import Link from "next/link";

import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
import { siteConfig } from "@/config/site";

export function PublicSiteHeader() {
  const { openSchedule } = useScheduleAppointment();

  return (
    <header className="sticky top-0 z-50 w-full bg-primary shadow-md">
      <div className="mx-auto flex min-h-[80px] w-full max-w-[1600px] items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8 xl:h-[110px]">
        <Link href="/" aria-label={`${siteConfig.name} home`}>
          <Image
            src="/logo/Group%20151.svg"
            alt={siteConfig.name}
            width={345}
            height={116}
            priority
            className="h-auto w-[170px] shrink-0 sm:w-[210px] lg:w-[270px]"
          />
        </Link>
        <button
          type="button"
          onClick={openSchedule}
          className="flex h-[44px] shrink-0 cursor-pointer flex-col items-center justify-center gap-[1px] bg-gold px-3 text-center font-secondary text-[9px] leading-[1.15] font-bold text-primary uppercase transition-colors hover:bg-gold/90 sm:px-6 sm:text-[11px] xl:h-[58px] xl:w-[225px] xl:gap-[2px] xl:p-[10px_24px] xl:text-[16px] xl:leading-[1.2]"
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
  );
}
