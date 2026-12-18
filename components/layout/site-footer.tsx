"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { siteLogo } from "@/config/logo";
import { siteConfig } from "@/config/site";
import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
import {
  adminProfile,
  getStoredAdmin,
  type AdminProfile,
} from "@/lib/auth-api";
import { TestimonialsDialog } from "@/components/layout/testimonials-dialog";
import { RemoteWorkDialog } from "@/components/layout/remote-work-dialog";
import { SalesKpiGuideDialog } from "@/components/layout/sales-kpi-guide-dialog";
import { AiSalesIntegrationDialog } from "@/components/layout/ai-sales-integration-dialog";
import { TwelveAdvantagesDialog } from "@/components/layout/twelve-advantages-dialog";
import { SocialMediaDialog } from "@/components/layout/social-media-dialog";
import { ContactDialog } from "@/components/layout/contact-dialog";
import { CancellationRefundDialog } from "@/components/layout/cancellation-refund-dialog";
import { ExecutiveMembershipDialog } from "@/components/landing/executive-membership-dialog";
import { WhoWeChooseDialog } from "@/components/layout/who-we-choose-dialog";

const HEADER_OFFSET = 110;

function toHash(href: string) {
  if (href.includes("#")) return `#${href.split("#")[1]}`;
  return null;
}

function toRoute(href: string) {
  // Real routes (e.g. /careers, /blogs) pass through untouched
  if (!href.includes("#")) return href;

  const hash = toHash(href);
  if (!hash) return href;
  if (hash === "#top") return "/";
  return `/${hash}`;
}

function scrollToHash(hash: string) {
  const targetId = hash.replace("#", "");

  if (!targetId || targetId === "top") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.history.pushState(null, "", "/");
    return;
  }

  const el = document.getElementById(targetId);
  if (!el) return;

  const top =
    el.getBoundingClientRect().top + window.pageYOffset - HEADER_OFFSET;

  window.scrollTo({ top, behavior: "smooth" });
  window.history.pushState(null, "", hash);
}

export function SiteFooter({
  showExecutiveMembership = false,
}: { showExecutiveMembership?: boolean } = {}) {
  const { footer, cta, name } = siteConfig;
  const allQuickLinks = footer.columns[0]?.groups[0]?.links ?? [];
  const assessmentLink = allQuickLinks.find(
    (link) => link.href === "/sales-alignment-assessment",
  );
  const quickLinks = allQuickLinks.filter(
    (link) => link.href !== "/sales-alignment-assessment",
  );
  const pathname = usePathname();
  const router = useRouter();
  const { openSchedule } = useScheduleAppointment();
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [account, setAccount] = useState<AdminProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadAccount = async () => {
      const profile =
        getStoredAdmin() ?? (await adminProfile().catch(() => null));
      if (!cancelled) setAccount(profile);
    };
    void loadAccount();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSectionClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    const hash = toHash(href);
    if (!hash) return;

    event.preventDefault();

    if (pathname !== "/") {
      router.push(toRoute(href));
      return;
    }

    scrollToHash(hash);
  };

  return (
    <footer className="relative z-10 w-full bg-[#030D22] text-white">
      {!account ? (
        <section
          id="cta"
          aria-label="Schedule a consultation"
          className="border-y border-white/10 py-8"
          style={{
            background:
              "linear-gradient(90deg, #030D22 0%, #071630 50%, #030D22 100%)",
          }}
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-4 px-5 py-3 sm:gap-6 sm:py-4 lg:flex-row lg:px-12">
            <div className="flex flex-row items-center text-left gap-3 sm:gap-5">
              <div className="hidden sm:flex size-12 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[#d48c27]">
                <Image
                  src="/icons/footer-icon.svg"
                  alt=""
                  width={48}
                  height={48}
                  className="size-10 shrink-0"
                  unoptimized
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <h2 className="font-heading text-[14px] font-bold leading-snug text-white sm:text-[20px] lg:text-[26px]">
                  {footer.ctaTitle}
                </h2>
                <p className="font-body text-[11px] text-white/60 sm:text-[13px]">
                  {footer.ctaSubtitle}
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-center gap-1.5 sm:w-auto sm:items-end sm:gap-2">
              <button
                type="button"
                onClick={openSchedule}
                className="flex h-[40px] w-full items-center justify-center bg-[#d48c27] font-body text-[11px] font-bold tracking-[0.08em] text-white uppercase shadow-sm transition-colors hover:bg-[#b8781e] sm:h-[46px] sm:w-[260px] sm:text-[13px]"
              >
                {cta.label}
              </button>
              <button
                type="button"
                onClick={() => setIsContactOpen(true)}
                className="cursor-pointer font-body text-[11px] text-white/80 underline-offset-4 hover:underline sm:text-[13px]"
              >
                {footer.contactLinkLabel}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-[#020B1E] py-12 lg:py-14" id="contact">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-5 lg:px-12">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr] lg:items-start lg:gap-16">
            <div className="flex max-w-[420px] flex-col gap-6">
              <Link href="/" className="inline-flex w-fit items-center">
                <Image
                  {...siteLogo}
                  alt={name}
                  className="h-auto w-[280px] sm:w-[320px]"
                />
              </Link>
            </div>

            <div className="flex flex-col gap-4">
              <h3 className="font-body text-[13px] font-extrabold tracking-[0.14em] text-white uppercase">
                Quick Actions
              </h3>
              <ul className="grid grid-cols-3 gap-x-6 gap-y-2.5 font-body text-[13px] text-white/70">
                {quickLinks.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={toRoute(link.href)}
                      onClick={(e) => handleSectionClick(e, link.href)}
                      className="inline-flex items-center gap-2 transition-colors hover:text-[#d48c27]"
                    >
                      <span
                        aria-hidden
                        className="size-1 shrink-0 rounded-full bg-[#d48c27]/70"
                      />
                      {link.href === "/blogs"
                        ? "Executive Insights"
                        : link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <TestimonialsDialog variant="link" />
                </li>
                <li>
                  <SalesKpiGuideDialog />
                </li>
                <li>
                  <RemoteWorkDialog />
                </li>
                {assessmentLink ? (
                  <li>
                    <Link
                      href={assessmentLink.href}
                      className="inline-flex items-start gap-2 leading-snug transition-colors hover:text-[#d48c27]"
                    >
                      <span
                        aria-hidden
                        className="mt-1.5 size-1 shrink-0 rounded-full bg-[#d48c27]/70"
                      />
                      {assessmentLink.label}
                    </Link>
                  </li>
                ) : null}
                <li>
                  <AiSalesIntegrationDialog />
                </li>
                <li>
                  <TwelveAdvantagesDialog />
                </li>
                <li>
                  <CancellationRefundDialog />
                </li>
                <li>
                  <WhoWeChooseDialog variant="private" />
                </li>
                {showExecutiveMembership ? (
                  <li>
                    <ExecutiveMembershipDialog />
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <h3 className="font-body text-[13px] font-extrabold tracking-[0.14em] text-white uppercase">
                Contact
              </h3>
              <ul className="flex flex-col gap-3 font-body text-[13px] text-white/80">
                <li>
                  <a
                    href={`tel:+1${footer.contact.phone.replace(/\D/g, "")}`}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-white/8 bg-white/[0.03] px-3.5 py-3 text-left transition-colors hover:border-[#d48c27]/40 hover:bg-white/[0.05] hover:text-white"
                  >
                    <Image
                      src="/icons/call.svg"
                      alt=""
                      width={14}
                      height={14}
                      className="size-[14px] shrink-0"
                      unoptimized
                    />
                    <span>{footer.contact.phone}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${footer.contact.email}`}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-white/8 bg-white/[0.03] px-3.5 py-3 text-left transition-colors hover:border-[#d48c27]/40 hover:bg-white/[0.05] hover:text-white"
                  >
                    <Image
                      src="/icons/email.svg"
                      alt=""
                      width={14}
                      height={14}
                      className="size-[14px] shrink-0"
                      unoptimized
                    />
                    <span className="break-all">{footer.contact.email}</span>
                  </a>
                </li>
                <li className="flex items-center gap-3 rounded-lg border border-white/8 bg-white/[0.03] px-3.5 py-3">
                  <Image
                    src="/icons/domain.svg"
                    alt=""
                    width={14}
                    height={14}
                    className="size-[14px] shrink-0"
                    unoptimized
                  />
                  <span>{footer.contact.scope}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6">
            <div className="flex flex-col items-center justify-between gap-4 font-body text-[12px] text-white/50 sm:flex-row">
              <p className="max-w-[760px] text-center sm:text-left">
                © {new Date().getFullYear()} {name}. All rights reserved.{" "}
                {footer.copyrightNotice}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <span className="flex items-center gap-4">
                  <SocialMediaDialog />
                </span>
                {footer.legal.map((item) => (
                  <span key={item.label} className="flex items-center gap-4">
                    <span className="h-3 w-px bg-white/20" aria-hidden />
                    <Link
                      href={item.href}
                      className="transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <ContactDialog open={isContactOpen} onOpenChange={setIsContactOpen} />
    </footer>
  );
}
