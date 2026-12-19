"use client";
import { useRef } from "react";
import { LockKeyhole } from "lucide-react";
import {
  PublicReviewForm,
  type PublicReviewFormHandle,
} from "@/components/landing/public-review-form";
import { siteConfig } from "@/config/site";
import { LandingSectionNumber } from "@/components/landing/landing-section-number";
import { usePublicPolicyDialog } from "@/components/legal/public-policy-dialog";
import { useScheduleAppointment } from "@/components/schedule/schedule-provider";
export function PublicScheduleSection({
  sectionNumber,
}: {
  sectionNumber: number;
}) {
  const reviewFormRef = useRef<PublicReviewFormHandle>(null);
  const openReviewForm = () => reviewFormRef.current?.open();
  const copy = siteConfig.publicCover.schedule;
  const contact = siteConfig.footer.contact;
  const { openPolicy } = usePublicPolicyDialog();
  const { openSchedule } = useScheduleAppointment();
  return (
    <section
      id="getting-started"
      aria-labelledby="public-schedule-heading"
      className="relative bg-[#F5F2EC] px-4 pt-14 pb-10 text-primary sm:px-6 sm:py-16 lg:px-8 lg:py-24"
    >
      <LandingSectionNumber number={sectionNumber} />
      <div className="mx-auto w-full max-w-[900px] text-center">
        <p className="font-secondary text-xs font-bold tracking-[0.16em] text-bronze uppercase sm:text-sm">
          {copy.eyebrow}
        </p>
        <h2
          id="public-schedule-heading"
          className="mx-auto mt-4 max-w-6xl text-balance font-heading text-[26px] leading-[1.2] font-normal tracking-[-0.02em] text-primary sm:mt-5 sm:text-[34px] lg:text-[40px]"
        >
          {copy.heading}
        </h2>
        <div
          aria-hidden="true"
          className="mx-auto mt-5 h-1 w-16 bg-[#BD9B5A] sm:mt-6"
        />
        <p className="mt-4 font-body text-[16px] leading-6 font-bold sm:mt-5 sm:text-[18px] sm:leading-7">
          {copy.reassurance}
        </p>
      </div>

      <div className="mx-auto mt-10 flex w-full max-w-[715px] flex-col gap-8">
        <div
          className="rounded-[4px] border border-[#BD9B5A] bg-white px-6 py-8 text-primary sm:px-8 sm:py-12"
          onClick={openSchedule}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (
              e.target === e.currentTarget &&
              (e.key === "Enter" || e.key === " ")
            ) {
              e.preventDefault();
              openSchedule();
            }
          }}
        >
          <h3 className="mb-2 font-body text-[18px] leading-7 font-bold">
            {copy.option1.label}
          </h3>
          <p className="mb-3 font-body text-[15px] leading-6 font-bold text-bronze">
            {copy.option1.duration}
          </p>
          <p className="mb-6 font-body text-[15px] leading-7">
            {copy.option1.description}
          </p>
          <button
            type="button"
            className="inline-flex min-h-[56px] items-center justify-center rounded-[4px] bg-[#D3B171] px-4 py-3 font-secondary text-[14px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] sm:min-h-[62px] sm:px-6 sm:py-4 sm:text-[16px]"
            onClick={(e) => {
              e.stopPropagation();
              openSchedule();
            }}
          >
            {copy.option1.buttonLabel}
          </button>
        </div>
        <div
          className="rounded-[4px] border border-[#BD9B5A] bg-white px-6 py-8 text-primary sm:px-8 sm:py-12"
          onClick={openReviewForm}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (
              e.target === e.currentTarget &&
              (e.key === "Enter" || e.key === " ")
            ) {
              e.preventDefault();
              openReviewForm();
            }
          }}
        >
          <h3 className="mb-2 font-body text-[18px] leading-7 font-bold">
            {copy.option2.label}
          </h3>
          <p className="mb-3 font-body text-[15px] leading-6 font-bold text-bronze">
            {copy.option2.duration}
          </p>
          <p className="mb-6 font-body text-[15px] leading-7">
            {copy.option2.description}
          </p>
          <button
            type="button"
            className="inline-flex min-h-[56px] items-center justify-center rounded-[4px] bg-[#D3B171] px-4 py-3 font-secondary text-[14px] leading-snug font-bold text-primary transition-colors hover:bg-[#C8A264] sm:min-h-[62px] sm:px-6 sm:py-4 sm:text-[16px]"
            onClick={(e) => {
              e.stopPropagation();
              openReviewForm();
            }}
          >
            {copy.option2.buttonLabel}
          </button>
          <p className="mt-4 font-body text-[14px] leading-6 sm:text-[15px]">
            {copy.option2.note}
          </p>
        </div>
        <div className="rounded-[4px] border border-[#BD9B5A] bg-white px-6 py-8 text-primary sm:px-8 sm:py-12">
          <h3 className="mb-4 font-body text-[18px] leading-7 font-bold">
            {copy.option3Label}
          </h3>
          <a
            href={`tel:+1${contact.phone.replace(/\D/g, "")}`}
            className="inline-block font-body text-[24px] leading-tight font-bold text-bronze underline-offset-4 hover:underline sm:text-[27px]"
          >
            1-{contact.phone}
          </a>
          <a
            href={`mailto:${contact.email}`}
            onClick={() => {
              window.location.href = `mailto:${contact.email}`;
            }}
            className="mt-3 block break-all font-body text-[14px] leading-6 text-primary underline underline-offset-2 hover:text-bronze sm:text-[16px] sm:leading-7"
          >
            {contact.email}
          </a>
        </div>
      </div>

      <PublicReviewForm reviewFormRef={reviewFormRef} />

      <hr
        aria-hidden="true"
        className="mx-auto mt-14 w-full max-w-[715px] border-0 border-t border-[#BD9B5A] sm:mt-16"
      />

      <aside className="mx-auto mt-14 w-full max-w-[715px] rounded-[4px] border border-[#BD9B5A] bg-white px-6 py-7 text-center sm:mt-16 sm:px-8">
        <LockKeyhole
          className="mx-auto size-10 text-bronze"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <h3 className="mt-4 font-body text-[18px] leading-7 font-bold">
          {copy.privacyTitle}
        </h3>
        <p className="mt-3 font-body text-[14px] leading-6 sm:text-[16px] sm:leading-7">
          {copy.privacyMessage}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 font-body text-[15px] sm:text-[16px]">
          <button
            type="button"
            onClick={() => openPolicy("privacy")}
            className="cursor-pointer border-0 bg-transparent p-0 underline underline-offset-2 hover:text-bronze"
          >
            Privacy Policy
          </button>
          <span aria-hidden="true" className="text-bronze">
            |
          </span>
          <button
            type="button"
            onClick={() => openPolicy("terms")}
            className="cursor-pointer border-0 bg-transparent p-0 underline underline-offset-2 hover:text-bronze"
          >
            Terms of Use
          </button>
        </div>
      </aside>
    </section>
  );
}
