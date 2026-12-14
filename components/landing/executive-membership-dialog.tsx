"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { siteConfig } from "@/config/site";
import { requestClientSignup } from "@/lib/auth-api";
import { toast } from "@/lib/toast";

const benefits = [
  [
    "Your Own Private Executive Dashboard",
    "Access your membership resources and sales performance information in one convenient location.",
  ],
  [
    "Sales Alignment Assessment",
    "Establish a baseline score to help identify potential strengths and weaknesses within your sales organization.",
  ],
  [
    "Interactive Sales Performance Blueprint",
    "Explore the 12 Sales Performance Components™ and understand how each contributes to overall sales organizational effectiveness.",
  ],
  [
    "Executive Insights & Educational Resources",
    "Access articles, practical case examples and actionable recommendations designed specifically for business and sales leaders.",
  ],
  [
    "Complimentary 30-Minute Sales Performance Review",
    "Discuss your sales challenges and explore potential opportunities for improvement with NORTH POINT SALES GROUP.",
  ],
] as const;

const fields = [
  {
    name: "name",
    label: "Full Name",
    type: "text",
    autoComplete: "name",
    maxLength: 120,
  },
  {
    name: "executiveTitle",
    label: "Executive Title",
    type: "text",
    autoComplete: "organization-title",
    maxLength: 150,
  },
  {
    name: "companyName",
    label: "Company Name",
    type: "text",
    autoComplete: "organization",
    maxLength: 150,
  },
  {
    name: "email",
    label: "Business Email Address",
    type: "email",
    autoComplete: "email",
    maxLength: 255,
  },
  {
    name: "businessPhone",
    label: "Business Phone Number",
    type: "tel",
    autoComplete: "tel",
    maxLength: 50,
  },
  {
    name: "companyWebsite",
    label: "Company Website",
    type: "text",
    autoComplete: "url",
    maxLength: 255,
  },
];

const controlClass =
  "block w-full rounded-md border border-[#AAB5C0] bg-white px-3 py-2 text-base text-primary focus-visible:outline-2 focus-visible:outline-bronze";
const buttonClass =
  "inline-flex min-h-12 cursor-pointer items-center justify-center rounded bg-[#D3B171] px-4 py-3 text-center font-bold text-primary uppercase hover:bg-[#C8A264] disabled:cursor-wait disabled:opacity-70";

export function ExecutiveMembershipDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { revenueOptions, teamSizeOptions } = siteConfig.publicCover.schedule;
  const focusRegistrationHeading = useCallback(
    (heading: HTMLHeadingElement | null) => {
      heading?.focus();
    },
    [],
  );

  function changeOpen(next: boolean) {
    if (submitting) return;
    setOpen(next);
    if (!next) {
      setShowRegistration(false);
      setError("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const email = read("email");
    const password = String(data.get("password") ?? "");

    if (password !== data.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await requestClientSignup({
        name: read("name"),
        email,
        password,
        membershipProfile: {
          executiveTitle: read("executiveTitle"),
          companyName: read("companyName"),
          businessPhone: read("businessPhone"),
          companyWebsite: read("companyWebsite"),
          annualGrossSales: read("annualGrossSales"),
          salesRepresentatives: read("salesRepresentatives"),
        },
      });
      toast.afterRedirect("Verification code sent. Check your email.");
      router.push(
        `/verification-code?purpose=SIGNUP&email=${encodeURIComponent(email)}`,
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not submit your membership request.",
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger className="inline-flex cursor-pointer items-start gap-2 text-left font-body text-[13px] leading-snug text-white/70 transition-colors hover:text-[#d48c27]">
        <span
          aria-hidden="true"
          className="mt-1.5 size-1 shrink-0 rounded-full bg-[#d48c27]/70"
        />
        <span>
          Complimentary Executive Membership National Sales Performance
          Association (NPSA)
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[101] max-h-[90dvh] w-[calc(100%-2rem)] max-w-[715px] -translate-1/2 overflow-y-auto overscroll-contain rounded-xl bg-white p-5 font-body text-primary shadow-2xl sm:p-8">
          <Dialog.Close
            aria-label="Close"
            className="absolute top-4 right-4 cursor-pointer rounded p-1 hover:bg-muted"
          >
            <X aria-hidden="true" className="size-5" />
          </Dialog.Close>
          <Dialog.Title className="pr-8 font-heading text-xl font-bold uppercase sm:text-2xl">
            Complimentary Executive Membership
          </Dialog.Title>
          <Dialog.Description className="mt-2 font-semibold text-bronze">
            National Sales Performance Association (NPSA)
          </Dialog.Description>
          {showRegistration ? (
            <form onSubmit={submit} className="mt-6 grid gap-4">
              <h3
                tabIndex={-1}
                ref={focusRegistrationHeading}
                className="font-heading text-xl font-bold"
              >
                Membership Registration Form
              </h3>
              {fields.map(({ name, label, ...props }) => (
                <label key={name} className="grid gap-1 text-sm font-semibold">
                  {label}
                  <input
                    name={name}
                    required
                    className={controlClass}
                    {...props}
                  />
                </label>
              ))}
              {(
                [
                  ["annualGrossSales", "Annual Gross Sales", revenueOptions],
                  [
                    "salesRepresentatives",
                    "Number of Sales Representatives",
                    teamSizeOptions,
                  ],
                ] as const
              ).map(([name, label, options]) => (
                <label key={name} className="grid gap-1 text-sm font-semibold">
                  {label}
                  <select
                    name={name}
                    required
                    defaultValue=""
                    className={controlClass}
                  >
                    <option value="" disabled>
                      Select an option
                    </option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              ))}
              {(
                [
                  ["password", "Create Password"],
                  ["confirmPassword", "Confirm Password"],
                ] as const
              ).map(([name, label]) => (
                <label key={name} className="grid gap-1 text-sm font-semibold">
                  {label}
                  <input
                    name={name}
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={72}
                    className={controlClass}
                  />
                </label>
              ))}
              {error ? (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting}
                className={buttonClass}
              >
                {submitting
                  ? "Sending verification code…"
                  : "Create My Complimentary Membership"}
              </button>
              <p className="text-center text-sm">
                Already a member?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-bronze underline"
                >
                  Existing User Login
                </Link>
              </p>
            </form>
          ) : (
            <div className="mt-5 space-y-4 leading-7">
              <p className="font-bold">
                An Exclusive Resource for Business Owners, CEOs and Sales
                Executives
              </p>
              <p>
                NORTH POINT SALES GROUP invites you to become a complimentary
                member of the National Sales Performance Association,
                established to help business leaders improve sales performance,
                strengthen sales systems and better support sales leadership.
              </p>
              <p>
                Whether or not you choose to engage our professional services,
                your membership provides ongoing access to valuable resources
                designed to help you identify opportunities for improvement
                within your existing sales organization.
              </p>
              <h3 className="font-heading text-xl font-bold">
                Your Complimentary Membership Includes
              </h3>
              <ul className="list-disc space-y-2 pl-5 marker:text-bronze">
                {benefits.map(([title, description]) => (
                  <li key={title}>
                    <strong>{title}</strong>
                    <p>{description}</p>
                  </li>
                ))}
              </ul>
              <p className="font-bold">
                No Membership Fees. No Purchase Required. No Obligation.
              </p>
              <p>
                Your complimentary membership is available regardless of whether
                you choose to engage NORTH POINT SALES GROUP for professional
                services.
              </p>
              <p>
                Our objective is to provide value today and earn your confidence
                over time.
              </p>
              <button
                type="button"
                onClick={() => setShowRegistration(true)}
                className={buttonClass}
              >
                Activate My Complimentary Membership
              </button>
              <p className="text-sm">
                Your information is kept confidential and will never be sold to
                third parties.
              </p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
