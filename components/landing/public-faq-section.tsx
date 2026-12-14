import { ChevronDown } from "lucide-react";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";

const faqs = [
  {
    question: "Why is the full website private?",
    answer:
      "Our complete website houses proprietary sales methodologies, diagnostic tools, and implementation frameworks developed over 40 years in B2B sales. Keeping this environment private protects our intellectual property and ensures prospective clients review our approach in the proper context during a private online presentation.",
  },
  {
    question:
      "Why don’t you publish client names, case studies, or testimonials?",
    answer:
      "Strict client confidentiality is foundational to our firm. We never publish client names, logos, case studies, or testimonials. Our clients view their sales organization improvements as a proprietary competitive advantage and prefer that competitors remain unaware of their internal initiatives. Every engagement is handled with complete discretion.",
  },
  {
    question: "What happens during the Complimentary Sales Performance Review?",
    answer:
      "The 30-minute review is a confidential, one-on-one working session with a Sales Performance Implementation Specialist. We discuss your current sales structure, pinpoint bottlenecks across your sales performance, systems, or leadership, and determine whether a focused or comprehensive engagement makes sense. There is no cost and no obligation.",
  },
  {
    question: "How are your engagements structured and priced?",
    answer:
      "Every company has different needs, so we never use one-size-fits-all packages. Following our initial review and private online presentation, we define the exact engagement scope, timeline, measurable performance indicators, and total investment in writing before any financial commitment is made.",
  },
  {
    question:
      "How are you different from traditional sales trainers or consultants?",
    answer:
      "Most consultants deliver a report or run a one-off training seminar and leave your team to figure out the rest. We focus on actual implementation—working alongside your leadership in a done-with-you or done-for-you capacity to strengthen systems, improve closing ratios, and drive sustainable bottom-line results with minimal disruption to daily operations.",
  },
  {
    question: "What types of companies do you work with?",
    answer:
      "We partner with established B2B organizations across a wide range of industries—regardless of product complexity or sales cycle length. You bring the industry, product, and customer expertise; we bring proven sales process, pipeline management, and sales leadership execution.",
  },
];

export function PublicFaqSection({ sectionNumber }: { sectionNumber: number }) {
  return (
    <section
      id="faqs"
      aria-labelledby="public-faq-heading"
      className="relative bg-background px-4 pt-14 pb-10 text-primary sm:px-8 sm:py-16 lg:py-20"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto max-w-[825px]">
        <p className="text-center font-secondary text-xs font-bold tracking-[0.16em] text-bronze sm:text-sm">
          FAQs
        </p>
        <h2
          id="public-faq-heading"
          className="mt-3 text-center font-heading text-[26px] leading-tight sm:text-[34px] lg:text-[40px]"
        >
          Frequently Asked Questions
        </h2>
        <div className="mt-8 divide-y divide-[#DEDAD2] border-y border-[#DEDAD2]">
          {faqs.map(({ question, answer }) => (
            <details key={question} name="public-faqs" className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-body font-bold hover:text-bronze [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 text-bronze group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 font-body leading-7">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
