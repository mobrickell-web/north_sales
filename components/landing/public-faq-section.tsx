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
    question:
      "What is the difference between the 15-minute introductory phone call and the 30-minute Complimentary Sales Performance Review?",
    answer: [
      {
        title: "15-Minute Introductory Phone Call",
        description:
          "A brief conversation to answer your questions, discuss your sales performance concerns and determine whether our services may be a good fit for your organization.",
      },
      {
        title: "30-Minute Complimentary Sales Performance Review",
        description:
          "A more in-depth telephone conversation about your current sales organization, potential areas for improvement and how NORTH POINT SALES GROUP may help improve sales performance, productivity and profitability.",
      },
    ],
    closing:
      "Both appointments are confidential, complimentary and without obligation.",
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
      "We work directly with your sales team and leadership to identify and implement practical improvements. Our done-with-you and done-for-you approach helps strengthen sales systems, improve productivity, increase closing ratios and support long-term sales growth and profitability.",
  },
  {
    question: "What types of companies do you work with?",
    answer:
      "We work with established B2B companies across a wide range of industries that have an existing sales force. You bring the industry, product and customer knowledge. We bring expertise in sales processes, pipeline management and sales leadership, along with hands-on implementation support.",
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
          {faqs.map(({ question, answer, closing }) => (
            <details key={question} name="public-faqs" className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-body font-bold hover:text-bronze [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 text-bronze group-open:rotate-180"
                />
              </summary>
              {typeof answer === "string" ? (
                <p className="pb-5 font-body leading-7">{answer}</p>
              ) : (
                <div className="space-y-4 pb-5 font-body leading-7">
                  {answer.map(({ title, description }) => (
                    <div key={title}>
                      <h3 className="font-bold">{title}</h3>
                      <p>{description}</p>
                    </div>
                  ))}
                  {closing && <p>{closing}</p>}
                </div>
              )}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
