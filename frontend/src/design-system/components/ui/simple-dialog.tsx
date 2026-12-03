import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/design-system/components/ui/sheet";

interface SimpleDialogProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  widthClassName?: string;
}

// A drop-in, same-shape replacement for the legacy components/ui/Modal.tsx
// (isOpen/title/onClose/children/widthClassName) so every screen's existing
// create/edit/register modal migrates with a one-line import swap.
//
// Application-shell pass (2026-07-27, "Drawers: instead of opening every
// form as a popup, use right-side drawers where appropriate -- Edit Asset,
// Edit Vendor, Edit Purchase Order"): those three examples, and every other
// create/edit form in the app, already go through this one component --
// swapping its internals from Dialog (centered modal) to Sheet (right-side
// drawer) converts all ~10 of them at once, not just the three named
// examples, with zero per-page changes. Sheet is built on the exact same
// Radix Dialog primitive underneath, so focus trap/Escape/aria-modal
// behavior is unchanged. `widthClassName` still means "how wide" (callers
// pass max-w-lg/2xl/5xl) -- Sheet's own side="right" variant hardcodes
// max-w-md, but `cn()`'s tailwind-merge resolves the conflict in the
// caller's favor (last matching max-w-* utility wins), the same mechanism
// this file already relied on for the old Dialog width override.
//
// Renew Design Language, structural redesign: the app's longest forms
// (Purchase Orders, Register & Tag) can run well past one screen's height.
// The title stays pinned to the top of the drawer while the form body
// scrolls beneath it, at zero cost to every one of the ~10 consuming
// screens: `children` is unchanged, so no per-page form markup needed to
// change to get this.
export function SimpleDialog({ isOpen, title, onClose, children, widthClassName = "max-w-lg" }: SimpleDialogProps) {
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className={cn("flex h-full flex-col", widthClassName)}>
        <SheetHeader className="shrink-0 border-b border-slate-100 pb-4 pr-8 dark:border-gray-800">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto pt-1">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
