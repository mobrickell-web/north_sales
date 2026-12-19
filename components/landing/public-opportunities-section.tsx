"use client";

import { useRef } from "react";
import {
  PublicReviewForm,
  type PublicReviewFormHandle,
} from "@/components/landing/public-review-form";
import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";

export function PublicOpportunitiesSection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const reviewFormRef = useRef<PublicReviewFormHandle>(null);
  const { opportunities } = siteConfig.publicCover;

  return (
    <section
      id="sales-challenges"
      aria-labelledby="public-opportunities-heading"
      className="relative w-full bg-[#F5F2EC] px-4 pt-14 pb-10 text-primary sm:px-8 sm:py-16 lg:py-20"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[900px] text-center">
        <p className="font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {opportunities.eyebrow}
        </p>
        <h2
          id="public-opportunities-heading"
          className="mx-auto mt-3 max-w-4xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-4 sm:text-[34px] lg:text-[40px]"
        >
          {opportunities.heading}
        </h2>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-1 w-16 bg-[#BD9B5A]"
        />

        <ol className="mx-auto mt-7 max-w-[825px] divide-y divide-[#DEDAD2] border-b border-[#DEDAD2] text-left">
          {opportunities.items.map((item, index) => (
            <li
              key={item}
              className="flex min-h-[52px] items-start gap-3 py-3 font-body text-[15px] leading-6 text-primary sm:min-h-[58px] sm:items-center sm:gap-5 sm:py-3 sm:text-[18px] sm:leading-7"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-bronze font-secondary text-xs font-bold text-bronze sm:mt-0 sm:size-[26px] sm:text-sm"
              >
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>

        <p className="mx-auto mt-6 max-w-[980px] font-body text-[15px] leading-6 text-primary sm:text-[18px] sm:leading-8">
          {opportunities.introduction}
        </p>
        <button
          type="button"
          onClick={() => reviewFormRef.current?.open()}
          className="mt-7 inline-flex min-h-[56px] w-full max-w-[586px] cursor-pointer md:w-auto md:max-w-none md:px-10 md:whitespace-nowrap items-center justify-center rounded-[4px] bg-[#D3B171] px-4 py-3 font-secondary text-[14px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze sm:min-h-[72px] sm:px-5 sm:py-4 sm:text-[18px]"
        >
          {opportunities.buttonLabel}
        </button>
        <p className="mt-5 font-body text-[13px] text-primary sm:mt-6 sm:text-base">
          {opportunities.note}
        </p>
      </div>
      <PublicReviewForm
        reviewFormRef={reviewFormRef}
        idPrefix="opportunities-review"
      />
    </section>
  );
}
