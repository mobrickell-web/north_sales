"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save, Search } from "lucide-react";

import {
  AdminAlert,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/admin-ui";
import { AdminDropdown } from "@/components/admin/admin-dropdown";
import {
  getClientEngagement,
  listManageableClients,
  saveClientEngagement,
  type EngagementManagerDetail,
  type ManageableClient,
} from "@/lib/engagement-manager";
import {
  CLIENT_SEARCH_SCOPE_OPTIONS,
  clientMatchesQuery,
  type ClientSearchScope,
} from "@/lib/client-search";
import { cn } from "@/lib/utils";
import type { ClientEngagementStep } from "@/lib/client-dashboard";

type StepDraft = Omit<ClientEngagementStep, "ownerName" | "updatedAt"> & {
  ownerName: string;
  updatedAt: string;
};

type FormDraft = {
  companyName: string;
  startDate: string;
  endDate: string;
  durationDays: string;
  reviewStatus: string;
  reviewNote: string;
  steps: StepDraft[];
};

const DEFAULT_STEPS: StepDraft[] = [
  {
    step: "01",
    question: "Where are we?",
    focus: "Starting sales assessment and baseline measurements.",
    priority: "High",
    ownerName: "",
    status: "In review",
    updatedAt: "",
  },
  {
    step: "02",
    question: "What did we find?",
    focus: "Performance gaps and key findings.",
    priority: "High",
    ownerName: "",
    status: "In progress",
    updatedAt: "",
  },
  {
    step: "03",
    question: "What are we doing about it?",
    focus: "Agreed improvements and implementation actions.",
    priority: "Medium",
    ownerName: "",
    status: "In progress",
    updatedAt: "",
  },
  {
    step: "04",
    question: "Who is responsible?",
    focus: "Person responsible for each action and its completion.",
    priority: "Medium",
    ownerName: "",
    status: "In progress",
    updatedAt: "",
  },
  {
    step: "05",
    question: "Are we getting results?",
    focus: "KPI measurements and progress against agreed targets",
    priority: "High",
    ownerName: "",
    status: "Ongoing",
    updatedAt: "",
  },
];

const REVIEW_STATUSES = ["On track", "At risk", "Needs attention", "Completed"];

const STEP_STATUSES = ["Completed", "In review", "In progress", "Ongoing"];

function toDateInput(value: string | null | undefined) {
  return value ? value.slice(0, 10) : "";
}

function toForm(detail: EngagementManagerDetail | null): FormDraft {
  const saved = detail?.view;
  const raw = detail?.raw;
  const steps = saved?.steps?.length ? saved.steps : DEFAULT_STEPS;
  return {
    companyName: saved?.companyName ?? raw?.companyName ?? "",
    startDate: toDateInput(saved?.startDate ?? raw?.startDate),
    endDate: toDateInput(saved?.endDate ?? raw?.endDate),
    durationDays: String(saved?.durationDays ?? raw?.durationDays ?? 60),
    reviewStatus: saved?.reviewStatus ?? raw?.reviewStatus ?? "",
    reviewNote: saved?.reviewNote ?? raw?.reviewNote ?? "",
    steps: steps.map((step, index) => ({
      ...step,
      step: step.step || String(index + 1).padStart(2, "0"),
      ownerName: step.ownerName ?? "",
      updatedAt: toDateInput(step.updatedAt),
    })),
  };
}

const INPUT_CLASS = adminInputClass;

export function EngagementDetailsManager({
  adminName,
  initialClientId,
}: {
  adminName?: string;
  initialClientId?: string;
}) {
  const [clients, setClients] = useState<ManageableClient[]>([]);
  const [clientQuery, setClientQuery] = useState("");
  const [clientSearchScope, setClientSearchScope] =
    useState<ClientSearchScope>("all");
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<EngagementManagerDetail | null>(null);
  const [form, setForm] = useState<FormDraft>(toForm(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const detailRequest = useRef(0);

  const loadDetail = useCallback(async (clientId: string) => {
    const requestId = ++detailRequest.current;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const row = await getClientEngagement(clientId);
      if (detailRequest.current !== requestId) return;
      setDetail(row);
      setForm(toForm(row));
    } catch (cause) {
      if (detailRequest.current !== requestId) return;
      setDetail(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not load engagement details.",
      );
    } finally {
      if (detailRequest.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listManageableClients()
      .then((rows) => {
        if (!active) return;
        setClients(rows);
        const requested = initialClientId
          ? rows.find((row) => row.id === initialClientId)
          : undefined;
        const initial =
          requested ?? rows.find((row) => row.configured) ?? rows[0];
        if (initial) {
          setSelectedId(initial.id);
          void loadDetail(initial.id);
        } else {
          setLoading(false);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Could not load clients.",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [initialClientId, loadDetail]);

  const updateStep = (index: number, patch: Partial<StepDraft>) => {
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step, rowIndex) =>
        rowIndex === index ? { ...step, ...patch } : step,
      ),
    }));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedId) return;
    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      setError("End date must be on or after the start date.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await saveClientEngagement(selectedId, {
        companyName: form.companyName.trim() || null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        durationDays: form.durationDays ? Number(form.durationDays) : null,
        reviewStatus: form.reviewStatus || null,
        reviewNote: form.reviewNote.trim() || null,
        reviewedAt: form.reviewStatus ? new Date().toISOString() : null,
        steps: form.steps.map((step, index) => ({
          step: String(index + 1).padStart(2, "0"),
          question: step.question,
          focus: step.focus,
          priority: step.priority,
          ownerName: step.ownerName.trim() || null,
          status: step.status,
          updatedAt: step.updatedAt || null,
        })),
      });
      const updated = await getClientEngagement(selectedId);
      setDetail(updated);
      setForm(toForm(updated));
      setSuccess(
        "Engagement details saved and account converted to Client. Client dashboard functions are now enabled.",
      );
      setClients((current) =>
        current.map((c) =>
          c.id === selectedId
            ? { ...c, isProspect: false, configured: true }
            : c,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save changes.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-admin-canvas px-4 pb-12 text-admin-text sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-3 border-b border-admin-border bg-admin-surface px-4 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-admin-muted uppercase">
            {adminName ? `${adminName} · ` : ""}Engagement setup
          </p>
          <h1 className="mt-1 font-sans text-[22px] font-bold text-admin-navy">
            Manage engagement
          </h1>
        </div>
        <Link
          href={
            selectedId
              ? `/dashboard?client=${encodeURIComponent(selectedId)}`
              : "/dashboard"
          }
          className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-admin-border-strong bg-admin-surface px-3 text-[12px] font-semibold text-admin-text hover:bg-admin-soft"
        >
          <ArrowLeft className="size-3.5" />
          Back to dashboard
        </Link>
      </header>

      <div className="mx-auto w-full max-w-[1500px] pt-6">
        {error ? (
          <div className="mb-4">
            <AdminAlert>{error}</AdminAlert>
          </div>
        ) : null}
        {success ? (
          <p className="mb-4 text-[13px] font-medium text-admin-success">
            {success}
          </p>
        ) : null}

        <div className="mb-5 flex flex-col gap-3">
          <div className="grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,200px)] sm:items-end">
            <div>
              <label
                htmlFor="engagement-manage-client-search"
                className={adminLabelClass}
              >
                Search clients
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-admin-muted" />
                <input
                  id="engagement-manage-client-search"
                  type="search"
                  value={clientQuery}
                  onChange={(event) => setClientQuery(event.target.value)}
                  placeholder="Search by name, email or phone…"
                  aria-label="Search clients"
                  className={cn(adminInputClass, "pl-9")}
                />
              </div>
            </div>
            <div>
              <span className={adminLabelClass}>Search in</span>
              <AdminDropdown
                value={clientSearchScope}
                onChange={(value) =>
                  setClientSearchScope(value as ClientSearchScope)
                }
                options={CLIENT_SEARCH_SCOPE_OPTIONS}
                ariaLabel="Search field"
              />
            </div>
          </div>
          <div className="grid w-full gap-1.5 text-[12px] font-medium text-admin-text">
            <span>Client</span>
            <AdminDropdown
              value={selectedId}
              onChange={(clientId) => {
                setSelectedId(clientId);
                if (clientId) void loadDetail(clientId);
                else {
                  detailRequest.current += 1;
                  setDetail(null);
                  setForm(toForm(null));
                  setLoading(false);
                }
              }}
              placeholder="Select a client"
              options={[
                { value: "", label: "Select a client" },
                ...clients
                  .filter((client) =>
                    clientMatchesQuery(client, clientQuery, clientSearchScope),
                  )
                  .map((client) => ({
                    value: client.id,
                    label: `${client.companyName || client.name} · ${client.email}${
                      client.phone ? ` · ${client.phone}` : ""
                    }${
                      client.isProspect
                        ? " (prospect)"
                        : client.configured
                          ? " (configured)"
                          : ""
                    }`,
                  })),
              ]}
              ariaLabel="Client"
            />
          </div>
          {detail ? (
            <p className="text-[12px] text-admin-muted">
              Saved for {detail.clientName} · {detail.clientEmail}
            </p>
          ) : null}
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-[14px] text-admin-muted">
            <Loader2 className="size-4 animate-spin" />
            Loading engagement…
          </p>
        ) : !selectedId ? (
          <p className="rounded-lg border border-dashed border-admin-border bg-admin-surface px-4 py-8 text-center text-[14px] text-admin-muted">
            Select a client to manage its engagement.
          </p>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <section className="rounded-2xl border border-admin-border bg-admin-surface p-5 shadow-admin-card">
              <h2 className="text-[16px] font-bold text-admin-navy">
                Engagement details
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <label className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  Company name
                  <input
                    value={form.companyName}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        companyName: event.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  Start date
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        startDate: event.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  End date
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        endDate: event.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
                <div className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  <span>Duration</span>
                  <AdminDropdown
                    value={form.durationDays}
                    onChange={(val) =>
                      setForm((current) => ({
                        ...current,
                        durationDays: val,
                      }))
                    }
                    options={[
                      { value: "30", label: "30 days" },
                      { value: "45", label: "45 days" },
                      { value: "60", label: "60 days" },
                      { value: "75", label: "75 days" },
                      { value: "90", label: "90 days" },
                    ]}
                    ariaLabel="Duration"
                  />
                </div>
                <div className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  <span>Progress review</span>
                  <AdminDropdown
                    value={form.reviewStatus}
                    onChange={(val) =>
                      setForm((current) => ({
                        ...current,
                        reviewStatus: val,
                      }))
                    }
                    placeholder="Not recorded"
                    options={[
                      { value: "", label: "Not recorded" },
                      ...REVIEW_STATUSES.map((status) => ({
                        value: status,
                        label: status,
                      })),
                    ]}
                    ariaLabel="Progress review"
                  />
                </div>
                <label className="grid gap-1.5 text-[12px] font-medium text-admin-text">
                  Review note
                  <input
                    value={form.reviewNote}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        reviewNote: event.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
              <p className="mt-3 text-[11px] text-admin-muted">
                Time elapsed is calculated from these dates. Progress review is
                only what you record here.
              </p>
            </section>

            <section className="rounded-2xl border border-admin-border bg-admin-surface p-5 shadow-admin-card">
              <h2 className="text-[16px] font-bold text-admin-navy">
                Assessment &amp; Implementation
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted">
                The five preserved steps shown on the client dashboard.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-[980px] w-full text-left text-[12px]">
                  <thead className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
                    <tr className="border-b border-admin-border-subtle">
                      <th className="px-2 py-2">Step</th>
                      <th className="px-2 py-2">Question</th>
                      <th className="px-2 py-2">Focus</th>
                      <th className="px-2 py-2">Priority</th>
                      <th className="px-2 py-2">Owner</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.steps.map((step, index) => (
                      <tr
                        key={step.step}
                        className="border-b border-admin-border-subtle last:border-0"
                      >
                        <td className="px-2 py-2 font-semibold text-admin-gold-deep">
                          {step.step}
                        </td>
                        <td className="px-2 py-2">
                          <input
                            value={step.question}
                            onChange={(event) =>
                              updateStep(index, {
                                question: event.target.value,
                              })
                            }
                            className={INPUT_CLASS}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            value={step.focus}
                            onChange={(event) =>
                              updateStep(index, { focus: event.target.value })
                            }
                            className={INPUT_CLASS}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <AdminDropdown
                            value={step.priority}
                            onChange={(val) =>
                              updateStep(index, {
                                priority: val as StepDraft["priority"],
                              })
                            }
                            options={["High", "Medium"]}
                            size="sm"
                            ariaLabel={`Step ${step.step} Priority`}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            value={step.ownerName}
                            onChange={(event) =>
                              updateStep(index, {
                                ownerName: event.target.value,
                              })
                            }
                            className={INPUT_CLASS}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <AdminDropdown
                            value={step.status}
                            onChange={(val) =>
                              updateStep(index, {
                                status: val as StepDraft["status"],
                              })
                            }
                            options={STEP_STATUSES}
                            size="sm"
                            ariaLabel={`Step ${step.step} Status`}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="date"
                            value={step.updatedAt}
                            onChange={(event) =>
                              updateStep(index, {
                                updatedAt: event.target.value,
                              })
                            }
                            className={INPUT_CLASS}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-admin-navy px-5 text-[13px] font-semibold text-admin-surface hover:bg-admin-navy-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {saving ? "Saving…" : "Save engagement"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
