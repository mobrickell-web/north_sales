import Image from "next/image";

import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";

const pillarIcons: Record<string, string> = {
  performance: "/icons/p3.svg",
  systems: "/icons/p4.svg",
  leadership: "/icons/p5.svg",
};

export function PublicPillarsSection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const { pillars } = siteConfig.publicCover;

  return (
    <section
      id="three-pillars"
      aria-labelledby="public-pillars-heading"
      className="relative w-full bg-background px-4 pt-14 pb-10 text-primary sm:px-8 sm:py-16 lg:py-20"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[1168px] text-center">
        <p className="font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {pillars.eyebrow}
        </p>
        <h2
          id="public-pillars-heading"
          className="mx-auto mt-3 max-w-4xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-4 sm:text-[34px] lg:text-[40px]"
        >
          {pillars.heading}
        </h2>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-1 w-16 bg-[#BD9B5A]"
        />

        <div className="mt-7 grid grid-cols-1 gap-3 text-center sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pillars.items.map((pillar) => {
            const iconSrc = pillarIcons[pillar.id];

            return (
              <article
                key={pillar.id}
                className="flex flex-col items-center border border-[#E5D8C5] border-t-4 border-t-[#BD9B5A] bg-white px-5 py-6 sm:min-h-[280px] sm:px-7 sm:py-8 lg:min-h-[300px]"
              >
                <Image
                  src={iconSrc}
                  alt=""
                  aria-hidden="true"
                  width={78}
                  height={78}
                  unoptimized
                  className="size-14 shrink-0 object-contain sm:size-16"
                />
                <h3 className="mt-5 text-balance font-secondary text-[15px] leading-snug font-bold tracking-[0.02em] text-primary uppercase sm:mt-7 sm:text-[17px]">
                  {pillar.title}
                </h3>
                <p className="mt-3 max-w-sm font-body text-[15px] leading-[1.6] text-primary sm:mt-5 sm:text-[18px] sm:leading-[1.65]">
                  {pillar.description}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mx-auto mt-6 max-w-4xl font-body text-primary sm:mt-7">
          <h3 className="text-[15px] leading-6 font-bold sm:text-lg sm:leading-7">
            {pillars.closingTitle}
          </h3>
          <p className="mt-2 text-[14px] leading-6 sm:text-base sm:leading-7">
            {pillars.closingDescription}
          </p>
          <p className="mt-3 font-secondary text-[15px] font-bold text-bronze sm:text-base">
            {pillars.closingEmphasis}
          </p>
        </div>
      </div>
    </section>
  );
}
