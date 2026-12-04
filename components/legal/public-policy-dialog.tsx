"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { siteConfig } from "@/config/site";

export type PublicPolicyKind = "privacy" | "terms";

type PolicyBlock =
  | (typeof siteConfig.privacyPolicy.sections)[number]["blocks"][number]
  | (typeof siteConfig.termsOfUse.sections)[number]["blocks"][number];

type PublicPolicyDialogContextValue = {
  openPolicy: (policy: PublicPolicyKind) => void;
};

const PublicPolicyDialogContext =
  createContext<PublicPolicyDialogContextValue | null>(null);

function PolicyBlockContent({
  block,
  onOpenPrivacy,
}: {
  block: PolicyBlock;
  onOpenPrivacy: () => void;
}) {
  switch (block.type) {
    case "paragraph":
      return <p className="legal-page__text">{block.text}</p>;
    case "list":
      return (
        <ul className="legal-page__list">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "email":
      return (
        <p className="legal-page__text">
          <a className="legal-page__link" href={`mailto:${block.text}`}>
            {block.text}
          </a>
        </p>
      );
    case "contact":
      return (
        <div className="legal-page__contact">
          <p className="legal-page__contact-label">{block.company}</p>
          <p>
            Email:{" "}
            <a className="legal-page__link" href={`mailto:${block.email}`}>
              {block.email}
            </a>
          </p>
          <p>
            Telephone:{" "}
            <a
              className="legal-page__link"
              href={`tel:${block.phone.replace(/\D/g, "")}`}
            >
              {block.phone}
            </a>
          </p>
        </div>
      );
    case "internalLink":
      return (
        <p className="legal-page__text">
          {block.before}
          <button
            type="button"
            className="legal-page__link cursor-pointer border-0 bg-transparent p-0"
            onClick={onOpenPrivacy}
          >
            {block.label}
          </button>
          {block.after}
        </p>
      );
    default:
      return null;
  }
}

function PublicPolicyDialog({
  policy,
  onClose,
  onOpenPolicy,
}: {
  policy: PublicPolicyKind | null;
  onClose: () => void;
  onOpenPolicy: (policy: PublicPolicyKind) => void;
}) {
  const isPrivacy = policy === "privacy";
  const content = isPrivacy ? siteConfig.privacyPolicy : siteConfig.termsOfUse;
  const sections = content.sections as readonly {
    id: string;
    number: string;
    title: string;
    blocks: readonly PolicyBlock[];
  }[];

  return (
    <Dialog.Root
      open={policy !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[121] flex max-h-[90vh] w-[95vw] max-w-[680px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl transition-all animate-in fade-in-0 zoom-in-95 focus:outline-none">
          <Dialog.Close
            aria-label="Close policy dialog"
            className="absolute right-4 top-4 z-10 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 focus:outline-none"
          >
            <X className="size-5" />
          </Dialog.Close>

          <div className="shrink-0 border-b border-black/8 px-6 pt-6 pb-4 sm:px-8">
            <Dialog.Title className="pr-8 font-heading text-2xl text-primary sm:text-3xl">
              {content.title}
            </Dialog.Title>
            <Dialog.Description className="mt-2 font-body text-sm leading-6 text-[#40546A]">
              {isPrivacy
                ? siteConfig.privacyPolicy.hero.subtitle
                : siteConfig.termsOfUse.hero.subtitle}
            </Dialog.Description>
            <div className="mt-5 flex gap-3 font-body text-sm font-semibold">
              <button
                type="button"
                aria-pressed={isPrivacy}
                onClick={() => onOpenPolicy("privacy")}
                className={`rounded px-3 py-2 underline underline-offset-4 ${isPrivacy ? "bg-[#b17411] text-white" : "text-primary hover:bg-gray-100"}`}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                aria-pressed={!isPrivacy}
                onClick={() => onOpenPolicy("terms")}
                className={`rounded px-3 py-2 underline underline-offset-4 ${!isPrivacy ? "bg-[#b17411] text-white" : "text-primary hover:bg-gray-100"}`}
              >
                Terms of Use
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8">
            <div className="legal-page__intro">
              {content.intro.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <div className="legal-page__sections mt-8">
              {sections.map((section) => (
                <section
                  key={section.id}
                  className="legal-page__section"
                  aria-labelledby={`public-policy-${section.id}`}
                >
                  <h3
                    id={`public-policy-${section.id}`}
                    className="legal-page__section-title"
                  >
                    {section.number}. {section.title}
                  </h3>
                  <div className="legal-page__blocks">
                    {section.blocks.map((block, index) => (
                      <PolicyBlockContent
                        key={`${section.id}-${block.type}-${index}`}
                        block={block}
                        onOpenPrivacy={() => onOpenPolicy("privacy")}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-7 border-t border-black/8 pt-5">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="inline-flex h-11 min-w-[160px] cursor-pointer items-center justify-center rounded bg-[#b17411] px-6 font-secondary text-sm font-bold text-white transition-colors hover:bg-[#8f5d0e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                >
                  Close
                </button>
              </Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function PublicPolicyDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [policy, setPolicy] = useState<PublicPolicyKind | null>(null);
  const openPolicy = useCallback((nextPolicy: PublicPolicyKind) => {
    setPolicy(nextPolicy);
  }, []);
  const closePolicy = useCallback(() => setPolicy(null), []);
  const context = useMemo(() => ({ openPolicy }), [openPolicy]);

  return (
    <PublicPolicyDialogContext.Provider value={context}>
      {children}
      <PublicPolicyDialog
        policy={policy}
        onClose={closePolicy}
        onOpenPolicy={openPolicy}
      />
    </PublicPolicyDialogContext.Provider>
  );
}

export function usePublicPolicyDialog() {
  const context = useContext(PublicPolicyDialogContext);
  if (!context) {
    throw new Error(
      "usePublicPolicyDialog must be used inside PublicPolicyDialogProvider",
    );
  }
  return context;
}
