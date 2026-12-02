"use client";

import { useCallback, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, Trash2, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type DeleteConfirmationOptions = {
  /** Dialog heading, e.g. "Delete lead?" */
  title: string;
  /** Supporting text under the heading; what will be removed. */
  description?: React.ReactNode;
  /** Label for the destructive confirm button. Default "Delete". */
  confirmLabel?: string;
  /** Label shown while the async delete runs. Default "Deleting…". */
  busyLabel?: string;
  /** Label for the cancel button. Default "Cancel". */
  cancelLabel?: string;
  /** Fallback error text when `onConfirm` rejects without a message. */
  errorMessage?: string;
  /** Runs on confirm. Resolve to close; reject/throw to show an error in-dialog. */
  onConfirm: () => void | Promise<void>;
  /** Called after a successful `onConfirm`, before closing. */
  onSuccess?: () => void;
};

function defaultErrorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/**
 * Shared destructive-action confirmation popup.
 *
 * Usage (controlled):
 *   <DeleteConfirmationDialog
 *     open={target !== null}
 *     onOpenChange={(open) => !open && setTarget(null)}
 *     title="Delete KPI?"
 *     description={...}
 *     onConfirm={async () => { await deleteKpi(...); }}
 *   />
 *
 * The dialog manages its own busy + error state, closes itself on success,
 * and keeps itself open showing an error if `onConfirm` rejects.
 */
export function DeleteConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  busyLabel = "Deleting…",
  cancelLabel = "Cancel",
  errorMessage = "Could not delete. Please try again.",
  onConfirm,
  onSuccess,
}: DeleteConfirmationOptions & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (busy) return; // don't allow closing mid-delete
      if (!nextOpen) setError("");
      onOpenChange(nextOpen);
    },
    [busy, onOpenChange],
  );

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onSuccess?.();
      onOpenChange(false);
    } catch (cause) {
      setError(defaultErrorMessage(cause, errorMessage));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          role="alertdialog"
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100vw-24px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-admin-surface font-sans shadow-2xl"
        >
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-admin-border px-5 py-4 sm:px-6">
            <div>
              <Dialog.Title className="text-[18px] font-semibold text-admin-text-strong">
                {title}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[12px] leading-relaxed text-admin-muted">
                {description ?? "This can’t be undone."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              disabled={busy}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-admin-muted hover:bg-admin-soft hover:text-admin-text-strong disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="size-4" />
            </Dialog.Close>
          </header>

          <div className="px-5 py-4 sm:px-6">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-[#f3c9c9] bg-[#fdf3f3] px-3 py-2 text-[13px] text-[#8f2d2d]"
              >
                {error}
              </p>
            ) : null}
          </div>

          <footer className="flex items-center justify-end gap-2 border-t border-admin-border px-5 py-3 sm:px-6">
            <Dialog.Close
              disabled={busy}
              className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-admin-border-strong bg-admin-surface px-4 text-[12px] font-semibold text-admin-text-strong hover:bg-admin-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cancelLabel}
            </Dialog.Close>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={busy}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#8f2d2d] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#7a2525] disabled:cursor-wait disabled:opacity-70",
              )}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              {busy ? busyLabel : confirmLabel}
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Convenience hook so any delete button can open the shared confirmation popup
 * without wiring its own open/error state.
 *
 *   const { confirmDelete, dialog } = useDeleteConfirmation();
 *   ...
 *   <button onClick={() => confirmDelete({
 *     title: "Delete report?",
 *     description: row.title,
 *     onConfirm: () => deleteReport(...),
 *   })}>Delete</button>
 *   ...
 *   {dialog}
 */
export function useDeleteConfirmation() {
  const [options, setOptions] = useState<DeleteConfirmationOptions | null>(
    null,
  );

  const confirmDelete = useCallback((next: DeleteConfirmationOptions) => {
    setOptions(next);
  }, []);

  const dialog = (
    <DeleteConfirmationDialog
      open={options !== null}
      onOpenChange={(open) => {
        if (!open) setOptions(null);
      }}
      title={options?.title ?? ""}
      description={options?.description}
      confirmLabel={options?.confirmLabel}
      busyLabel={options?.busyLabel}
      cancelLabel={options?.cancelLabel}
      errorMessage={options?.errorMessage}
      onConfirm={options?.onConfirm ?? (() => undefined)}
      onSuccess={options?.onSuccess}
    />
  );

  return { confirmDelete, dialog };
}
