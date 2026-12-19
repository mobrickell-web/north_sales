"use client";

import { Check } from "lucide-react";

import { LandingSectionNumber } from "@/components/landing/landing-section-number";
import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
import { siteConfig } from "@/config/site";

export function PublicWhoWeChooseSection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const copy = siteConfig.footer.whoWeChoose;
  const { openSchedule } = useScheduleAppointment();

  return (
    <section
      id="who-we-choose"
      aria-labelledby="who-we-choose-heading"
      className="relative bg-[#F5F2EC] px-4 py-14 text-primary sm:px-6 sm:py-16 lg:px-8 lg:py-24"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[900px]">
        <div className="text-center">
          <p className="font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
            {copy.title}
          </p>
          <h2
            id="who-we-choose-heading"
            className="mx-auto mt-4 max-w-4xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-5 sm:text-[34px] lg:text-[40px]"
          >
            {copy.sectionHeading}
          </h2>
        </div>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-1 w-16 bg-[#BD9B5A]"
        />
        <div className="mt-8 space-y-5 font-body text-[16px] leading-7 sm:text-[18px]">
          {copy.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>{copy.criteriaIntro}</p>
          <ul className="space-y-2">
            {copy.criteria.map((criterion) => (
              <li key={criterion} className="flex items-start gap-3">
                <Check
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-[#BD9B5A]"
                  strokeWidth={2.5}
                />
                <span>{criterion}</span>
              </li>
            ))}
          </ul>
          {copy.closingParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p className="font-bold">{copy.closing}</p>
          <div className="pt-3 text-center">
            <button
              type="button"
              onClick={openSchedule}
              className="inline-flex min-h-[56px] items-center justify-center rounded-[4px] bg-[#D3B171] px-6 py-3 font-secondary text-[15px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD9B5A] sm:min-h-[62px] sm:px-8 sm:py-4 sm:text-[16px]"
            >
              {siteConfig.publicCover.access.consultationLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
