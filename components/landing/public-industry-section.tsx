import { siteConfig } from "@/config/site";

export function PublicIndustrySection() {
  const { industry } = siteConfig.publicCover;

  return (
    <section
      aria-labelledby="public-industry-heading"
      className="w-full bg-[#F5F2EC] px-4 py-10 text-primary sm:px-8 sm:py-16 lg:py-20"
    >
      <div className="mx-auto w-full max-w-[900px] text-center">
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

        <div className="mx-auto mt-6 flex max-w-[980px] flex-col gap-4 font-body text-[15px] leading-6 text-primary sm:mt-7 sm:text-[18px] sm:leading-8">
          {industry.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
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
