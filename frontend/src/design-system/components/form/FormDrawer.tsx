import type { FormEvent, ReactNode } from "react";
import { SimpleDialog } from "@/design-system/components/ui/simple-dialog";
import { Button } from "@/design-system/components/ui/button";

interface FormDrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting?: boolean;
  submitLabel?: string;
  /** Server-side error shown above the buttons. */
  error?: string | null;
  width?: "md" | "lg" | "xl";
  children: ReactNode;
}

const WIDTH = { md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-3xl" };

/** Create/edit form in Renew's right-hand drawer, with sticky Save/Cancel. */
export function FormDrawer({ open, title, onClose, onSubmit, submitting, submitLabel = "Save", error, width = "md", children }: FormDrawerProps) {
  return (
    <SimpleDialog isOpen={open} title={title} onClose={onClose} widthClassName={`${WIDTH[width]} w-full`}>
      <form onSubmit={onSubmit} noValidate className="flex min-h-full flex-col">
        <div className="flex-1 space-y-5 py-4">{children}</div>
        <div className="sticky bottom-0 -mx-6 mt-2 border-t border-slate-100 bg-[var(--color-card)] px-6 py-4 dark:border-gray-800">
          {error && (
            <p role="alert" className="mb-3 rounded-lg border border-ruby-200 bg-ruby-50 px-3 py-2 text-sm text-ruby-700 dark:border-ruby-500/30 dark:bg-ruby-500/10 dark:text-ruby-300">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    </SimpleDialog>
  );
}
