"use client";

import Link from "next/link";
import { LockKeyhole } from "lucide-react";

import { usePublicPolicyDialog } from "@/components/legal/public-policy-dialog";
import { siteConfig } from "@/config/site";

const quickLinks = [
  ["Three Pillars of Sales", "three-pillars"],
  ["Our Expertise", "our-expertise"],
  ["Six Common Sales Performance Challenges", "sales-challenges"],
  ["Why Our Website Is Private", "private-website-access"],
  ["The Boutique Advantage", "boutique-advantage"],
  ["Two Ways to Get Started", "getting-started"],
  ["Our Commitment", "our-commitment"],
  ["FAQs", "faqs"],
] as const;

export function PublicFooterSection() {
  const { footer, publicCover, name } = siteConfig;
  const { openPolicy } = usePublicPolicyDialog();
  const copy = publicCover.footer;
  const access = publicCover.access;
  const phoneDigits = footer.contact.phone.replace(/\D/g, "");

  const links = [
    ...footer.legal,
    { label: copy.contactLabel, href: "/#getting-started" },
    ...(access.loginLabel && access.loginHref
      ? [{ label: access.loginLabel, href: access.loginHref }]
      : []),
  ];

  return (
    <footer className="border-t-4 border-[#BD9B5A] bg-primary px-4 py-9 text-center text-white sm:border-t-[5px] sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col items-center">
        <div className="contents lg:flex lg:w-fit lg:max-w-full lg:flex-col lg:items-center">
          <p className="text-balance font-heading text-[21px] leading-tight tracking-[0.06em] sm:text-[30px] sm:tracking-[0.08em] lg:text-[34px]">
            {name}
          </p>
          <p className="mt-3 text-balance font-secondary text-[10px] leading-5 font-bold tracking-[0.12em] text-[#F0C982] sm:text-[13px] sm:tracking-[0.14em] lg:text-[15px]">
            {footer.taglinePrimary}
          </p>
          <p className="mt-2 font-secondary text-[9px] leading-5 tracking-[0.1em] sm:text-[11px] sm:tracking-[0.13em] lg:text-[12px]">
            {copy.subline}
          </p>
          <div aria-hidden="true" className="mt-6 h-1 w-16 bg-[#BD9B5A]" />

          <p className="mt-7 text-balance font-body text-[13px] leading-6 sm:text-[15px] lg:text-[16px]">
            {copy.serviceLine}
          </p>
          <nav
            aria-labelledby="public-footer-quick-links"
            className="mt-6 font-body text-sm sm:text-base lg:w-full lg:text-left lg:[contain:inline-size]"
          >
            <h2
              id="public-footer-quick-links"
              className="font-bold text-[#F0C982]"
            >
              Quick Links
            </h2>
            <Link
              href="/#top"
              className="mt-2 inline-block underline underline-offset-2 hover:text-[#F0C982]"
            >
              Back to Top
            </Link>
            <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2 sm:text-left lg:grid-cols-[minmax(0,1fr)_max-content]">
              {quickLinks.map(([label, id]) => (
                <li key={id}>
                  <Link
                    href={`/#${id}`}
                    className="underline underline-offset-2 hover:text-[#F0C982]"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-5 font-body text-[15px] leading-6 sm:text-[18px]">
          {footer.contact.location}
        </p>
        <a
          href={`tel:+1${phoneDigits}`}
          className="mt-5 font-body text-[22px] leading-8 font-bold hover:text-[#F0C982] sm:text-[27px]"
        >
          1-{footer.contact.phone}
        </a>
        <a
          href={`mailto:${footer.contact.email}`}
          className="mt-4 font-body text-[16px] leading-7 hover:text-[#F0C982] sm:text-[18px]"
        >
          {footer.contact.email}
        </a>

        <nav
          aria-label="Footer"
          className="mt-7 flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 font-body text-[12px] leading-6 font-semibold sm:gap-x-4 sm:text-[16px]"
        >
          {links.map((link, index) => (
            <span key={link.label} className="inline-flex items-center gap-4">
              {index > 0 ? <span aria-hidden="true">|</span> : null}
              {link.href === "/privacy-policy" ||
              link.href === "/terms-of-use" ? (
                <button
                  type="button"
                  onClick={() =>
                    openPolicy(
                      link.href === "/privacy-policy" ? "privacy" : "terms",
                    )
                  }
                  className="cursor-pointer border-0 bg-transparent p-0 underline underline-offset-2 hover:text-[#F0C982]"
                >
                  {link.label}
                </button>
              ) : (
                <Link
                  href={link.href}
                  className="underline underline-offset-2 hover:text-[#F0C982]"
                >
                  {link.label}
                </Link>
              )}
            </span>
          ))}
        </nav>
        <p className="mt-7 font-body text-[12px] leading-6 sm:text-[14px]">
          © {new Date().getFullYear()} {name}. {copy.copyrightSuffix}
        </p>

        <div className="mt-9 w-full border-t border-[#BD9B5A]/80 pt-8 sm:mt-11 sm:pt-10">
          <LockKeyhole
            aria-hidden="true"
            className="mx-auto size-10 text-[#F0C982] sm:size-12"
            strokeWidth={1.5}
          />
          <h2 className="mt-6 text-balance font-body text-[18px] leading-7 font-bold sm:mt-7 sm:text-[24px]">
            {copy.privateAccessTitle}
          </h2>
          {access.loginHref && access.loginLabel ? (
            <Link
              href={access.loginHref}
              className="mx-auto mt-7 inline-flex min-h-[58px] w-full max-w-[578px] items-center justify-center rounded-[4px] bg-[#D3B171] px-5 py-3 font-secondary text-[15px] leading-6 font-bold text-primary transition-colors hover:bg-[#C8A264] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0C982] sm:mt-8 sm:min-h-[70px] sm:px-6 sm:py-4 sm:text-[20px]"
            >
              {access.loginLabel.toUpperCase()}
            </Link>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
