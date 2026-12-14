import { ShieldCheck } from "lucide-react";

import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";

export function PublicCommunitySection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const { community } = siteConfig.publicCover;

  return (
    <section
      id="our-commitment"
      aria-labelledby="public-community-heading"
      className="bg-white px-2 py-2 sm:px-5 sm:py-5"
    >
      <div className="border-2 border-[#BD9B5A] bg-primary p-[2px] sm:border-[3px]">
        <div className="relative flex flex-col items-center justify-center border border-[#BD9B5A] bg-primary px-4 py-10 text-center text-white sm:min-h-[510px] sm:px-10 sm:py-16 lg:px-16 lg:py-20">
          <LandingSectionNumber number={sectionNumber} onDark />
          <ShieldCheck
            aria-hidden="true"
            className="size-11 text-[#EFC778] sm:size-16"
            strokeWidth={1.1}
          />
          <p className="mt-4 font-secondary text-sm font-bold tracking-[0.16em] text-[#EFC778] uppercase">
            {community.eyebrow}
          </p>
          <h2
            id="public-community-heading"
            className="mt-5 max-w-[650px] text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.015em] text-[#EFC778] sm:mt-6 sm:text-[34px] lg:text-[38px]"
          >
            {community.title}
          </h2>
          <div aria-hidden="true" className="mt-7 h-1 w-16 bg-[#BD9B5A]" />

          <ol className="mt-6 flex w-full max-w-[980px] flex-col gap-4 font-body text-[14px] leading-6 text-white sm:mt-7 sm:gap-5 sm:text-[17px] sm:leading-[1.8]">
            {community.paragraphs.map((paragraph, index) => (
              <li
                key={paragraph}
                className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-2 sm:grid-cols-[30px_minmax(0,1fr)] sm:gap-3"
              >
                <span className="text-right font-secondary font-bold text-[#EFC778]">
                  {index + 1}.
                </span>
                <p className="text-left">{paragraph}</p>
              </li>
            ))}
          </ol>

          <p className="mt-5 text-balance font-secondary text-[14px] leading-6 font-bold text-[#EFC778] sm:text-[17px] sm:leading-7">
            {community.closing}
          </p>
        </div>
      </div>
    </section>
  );
}
