"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { siteConfig } from "@/config/site";

export function WhoWeChooseDialog({
  variant = "public",
}: {
  variant?: "public" | "private";
}) {
  const [open, setOpen] = useState(false);
  const copy = siteConfig.footer.whoWeChoose;
  const linkClass =
    variant === "private"
      ? "inline-flex items-start gap-2 text-left leading-snug transition-colors hover:text-[#d48c27]"
      : "cursor-pointer border-0 bg-transparent p-0 underline underline-offset-2 hover:text-[#F0C982]";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={linkClass}>
          {variant === "private" ? (
            <span
              aria-hidden
              className="mt-1.5 size-1 shrink-0 rounded-full bg-[#d48c27]/70"
            />
          ) : null}
          {copy.linkLabel}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[101] flex max-h-[90vh] w-[min(92vw,720px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg bg-white text-primary shadow-2xl">
          <div className="relative shrink-0 border-b border-[#BD9B5A]/40 bg-white px-12 py-5 text-center sm:px-14 sm:py-6">
            <p className="font-secondary text-[11px] font-bold tracking-[0.12em] text-bronze uppercase sm:text-sm sm:tracking-[0.16em]">
              {copy.title}
            </p>
            <Dialog.Title className="mx-auto mt-3 max-w-xl text-balance font-heading text-[22px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-4 sm:text-[28px]">
              {copy.sectionHeading}
            </Dialog.Title>
            <div
              aria-hidden="true"
              className="mx-auto mt-4 h-1 w-16 bg-[#BD9B5A]"
            />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="absolute top-4 right-4 rounded p-1 hover:bg-gray-100 sm:top-5 sm:right-5"
              >
                <X aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain px-6 py-5 font-body text-base leading-7 sm:px-9">
            <div className="space-y-4">
              {copy.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <p>{copy.criteriaIntro}</p>
              <ul className="space-y-2">
                {copy.criteria.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <Check
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-[#BD9B5A]"
                      strokeWidth={2.5}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {copy.closingParagraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <p className="font-bold">{copy.closing}</p>
              <div className="border-t border-[#BD9B5A] pt-5 text-center">
                <h3 className="font-heading text-xl text-bronze">
                  {copy.gettingStartedTitle}
                </h3>
                <p className="mt-2">{copy.gettingStartedIntro}</p>
                <div className="mt-4 flex flex-col items-center gap-3">
                  <Link
                    href="/#getting-started"
                    onClick={() => setOpen(false)}
                    className="text-[#A66A12] underline underline-offset-2"
                  >
                    {copy.introductoryCallLabel}
                  </Link>
                  <Link
                    href="/#getting-started"
                    onClick={() => setOpen(false)}
                    className="text-[#A66A12] underline underline-offset-2"
                  >
                    {copy.salesReviewLabel}
                  </Link>
                </div>
                <p className="mt-4 font-bold">{copy.directContactLabel}</p>
                <a
                  href={`tel:+1${siteConfig.footer.contact.phone.replace(/\D/g, "")}`}
                  className="font-bold text-[#A66A12]"
                >
                  {siteConfig.footer.contact.phone}
                </a>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
