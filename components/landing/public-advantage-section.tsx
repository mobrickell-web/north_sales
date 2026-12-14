import { Check } from "lucide-react";

import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";
import { MeetTheFounderDialog } from "@/components/landing/meet-the-founder-dialog";

export function PublicAdvantageSection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const { advantage } = siteConfig.publicCover;

  return (
    <section
      id="boutique-advantage"
      aria-labelledby="public-advantage-heading"
      className="relative w-full bg-background px-4 pt-14 pb-10 text-primary sm:px-8 sm:py-16 lg:py-20"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[900px] text-center">
        <p className="font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {advantage.eyebrow}
        </p>
        <h2
          id="public-advantage-heading"
          className="mx-auto mt-3 max-w-4xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-4 sm:text-[34px] lg:text-[40px]"
        >
          {advantage.heading}
        </h2>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-1 w-16 bg-[#BD9B5A]"
        />

        <p className="mx-auto mt-6 max-w-[825px] font-body text-[15px] leading-6 text-primary sm:mt-7 sm:text-[18px] sm:leading-8">
          <MeetTheFounderDialog
            trigger={
              <button
                type="button"
                className="cursor-pointer text-bronze underline underline-offset-2 hover:text-primary"
              >
                {advantage.founderLink}
              </button>
            }
          />
          {advantage.introduction}
        </p>

        <ul className="mx-auto mt-7 max-w-[825px] divide-y divide-[#DEDAD2] border-b border-[#DEDAD2] text-left">
          {advantage.items.map((item) => (
            <li
              key={item}
              className="flex min-h-[52px] items-start gap-3 py-3 font-body text-[15px] leading-6 text-primary sm:min-h-[58px] sm:items-center sm:gap-5 sm:text-[18px] sm:leading-7"
            >
              <Check
                aria-hidden="true"
                className="mt-0.5 size-[18px] shrink-0 text-bronze sm:mt-0 sm:size-[22px]"
                strokeWidth={2.1}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <p className="mx-auto mt-6 max-w-[900px] font-body text-[15px] leading-6 text-primary sm:text-[18px] sm:leading-8">
          {advantage.closing}
        </p>
      </div>
    </section>
  );
}
