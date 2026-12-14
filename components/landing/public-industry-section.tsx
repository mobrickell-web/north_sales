import { Check } from "lucide-react";

import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";

export function PublicIndustrySection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const { industry } = siteConfig.publicCover;

  return (
    <section
      id="our-expertise"
      aria-labelledby="public-industry-heading"
      className="relative w-full bg-[#F5F2EC] px-4 pt-14 pb-10 text-primary sm:px-8 sm:pt-24 sm:pb-16 lg:py-20"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[900px] text-center">
        <p className="mb-3 font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {industry.eyebrow}
        </p>
        <h2
          id="public-industry-heading"
          className="mx-auto max-w-[780px] text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] whitespace-pre-line text-primary sm:text-[34px] lg:text-[40px]"
        >
          {industry.heading}
        </h2>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-1 w-16 bg-[#BD9B5A]"
        />

        <div className="mx-auto mt-6 flex w-full max-w-[880px] flex-col gap-4 text-left font-body text-[15px] leading-6 text-primary sm:mt-7 sm:gap-5 sm:text-[18px] sm:leading-8">
          {industry.paragraphs.map((paragraph) => (
            <div
              key={paragraph}
              className="grid grid-cols-[20px_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[24px_minmax(0,1fr)] sm:gap-4"
            >
              <Check
                aria-hidden="true"
                className="mt-0.5 size-[18px] text-bronze sm:mt-1 sm:size-5"
                strokeWidth={2.1}
              />
              <p className="min-w-0">{paragraph}</p>
            </div>
          ))}
        </div>

        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-px w-full max-w-[825px] bg-[#BD9B5A] sm:mt-7"
        />
        <div className="mt-5 flex flex-col gap-1 text-balance font-secondary text-[14px] leading-6 font-bold text-bronze sm:mt-6 sm:text-[18px] sm:leading-8">
          {industry.closingLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
