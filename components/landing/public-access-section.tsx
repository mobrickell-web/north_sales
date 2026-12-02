"use client";

import Link from "next/link";
import { LockKeyhole } from "lucide-react";

import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
import { siteConfig } from "@/config/site";

export function PublicAccessSection() {
  const { openSchedule } = useScheduleAppointment();
  const { access } = siteConfig.publicCover;

  return (
    <section
      aria-labelledby="public-access-heading"
      className="bg-white px-2 py-2 text-primary sm:px-5 sm:py-5"
    >
      <div className="flex flex-col items-center justify-center border border-[#BD9B5A] px-4 py-10 text-center sm:min-h-[620px] sm:px-10 sm:py-16 lg:px-16 lg:py-20">
        <LockKeyhole
          aria-hidden="true"
          className="size-11 text-bronze sm:size-12"
          strokeWidth={1.35}
        />
        <p className="mt-3 font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {access.eyebrow}
        </p>
        <h2
          id="public-access-heading"
          className="mx-auto mt-4 max-w-4xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-5 sm:text-[34px] lg:text-[40px]"
        >
          {access.heading}
        </h2>
        <div aria-hidden="true" className="mt-6 h-1 w-16 bg-[#BD9B5A]" />

        <div className="mx-auto mt-6 flex w-full max-w-[980px] flex-col gap-4 font-body text-[15px] leading-6 text-primary sm:mt-7 sm:text-[18px] sm:leading-8">
          {access.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>

        <div className="mt-6 flex w-full max-w-[840px] flex-col justify-center gap-3 sm:mt-7 sm:gap-4 md:flex-row">
          <Link
            href={access.loginHref}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[4px] bg-[#D3B171] px-4 py-3 font-secondary text-[14px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze sm:min-h-[60px] sm:max-w-[264px] sm:px-6 sm:py-4 sm:text-[17px]"
          >
            {access.loginLabel}
          </Link>
          <button
            type="button"
            onClick={openSchedule}
            className="inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-[4px] bg-[#D3B171] px-4 py-3 font-secondary text-[14px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze sm:min-h-[60px] sm:max-w-[560px] sm:px-6 sm:py-4 sm:text-[17px]"
          >
            {access.consultationLabel}
          </button>
        </div>
        <p className="mt-4 font-body text-[13px] leading-5 text-primary sm:text-base sm:leading-6">
          {access.note}
        </p>
      </div>
    </section>
  );
}
