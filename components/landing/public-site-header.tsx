"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, LogIn } from "lucide-react";

import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
import { siteConfig } from "@/config/site";

export function PublicSiteHeader() {
  const { openSchedule } = useScheduleAppointment();
  const access = siteConfig.publicCover.access;
  const ctaLines = siteConfig.publicCover.hero.headerCtaLines;

  return (
    <header className="sticky top-0 z-50 w-full bg-primary shadow-md">
      <div className="mx-auto flex min-h-[80px] w-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8 xl:h-[110px]">
        <Link href="/" aria-label={`${siteConfig.name} home`}>
          <Image
            src="/logo/Group%20151.svg"
            alt={siteConfig.name}
            width={345}
            height={116}
            priority
            className="h-auto w-[150px] shrink-0 sm:w-[210px] lg:w-[270px]"
          />
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={openSchedule}
            aria-label={ctaLines.join(" ")}
            title={ctaLines.join(" ")}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center bg-gold text-primary transition-colors hover:bg-gold/90 sm:h-[44px] sm:w-auto sm:flex-col sm:gap-[1px] sm:px-5 sm:text-center sm:font-secondary sm:text-[11px] sm:leading-[1.15] sm:font-bold sm:uppercase xl:h-[58px] xl:w-auto xl:min-w-[225px] xl:gap-[2px] xl:p-[10px_24px] xl:text-[16px] xl:leading-[1.2]"
          >
            <CalendarDays
              aria-hidden="true"
              className="size-[18px] sm:hidden"
            />
            <span className="hidden w-full text-center leading-none sm:block">
              {ctaLines[0]}
            </span>
            <span className="hidden w-full text-center leading-none sm:block">
              {ctaLines[1]}
            </span>
          </button>
          {access.loginHref && access.loginLabel && (
            <Link
              href={access.loginHref}
              aria-label={access.loginLabel}
              title={access.loginLabel}
              className="inline-flex size-10 shrink-0 items-center justify-center border border-gold text-gold transition-colors hover:bg-gold hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:h-[44px] sm:w-auto sm:px-3 sm:font-secondary sm:text-[10px] sm:leading-none sm:font-bold sm:tracking-[0.06em] sm:uppercase xl:h-[58px] xl:px-5 xl:text-[14px]"
            >
              <LogIn aria-hidden="true" className="size-[18px] sm:hidden" />
              <span className="hidden sm:inline">{access.loginLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
