import { AlertTriangle } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/design-system/components/ui/dialog";

// Shared UI component pass (Master Data module review): a real duplicate
// found across ~11 existing screens (CompaniesPage, InventoryLocationsPage,
// WorkOrdersPage, SalesOrdersPage, SalesQuotationsPage, UsersPage,
// ManufacturersPage, SuppliersPage, DeviceModelsPage, EmployeesPage,
// AssetsPage, PurchaseOrdersPage) -- each hand-rolls its own
// `window.confirm("...")` before a destructive/state-changing action. A
// native browser confirm is unstyled, blocks the JS thread, and is
// inconsistent with the rest of the design system's own Dialog primitive
// (already used by SimpleDialog). `ConfirmDialog` is a drop-in, same-shape
// replacement built on the existing Dialog/DialogContent/DialogFooter
// primitives -- same "are you sure" semantics, same Button component,
// nothing new introduced. Existing screens are NOT modified as part of
// this pass (business logic/behavior untouched everywhere except the two
// Master Data screens, per this review's own "minimal updates where
// required" scope) -- this component is available for any screen's own
// window.confirm() call to be swapped in later, one screen at a time.
export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  isDestructive = false,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {isDestructive && <AlertTriangle className="h-5 w-5 text-ruby-600 dark:text-ruby-400" />}
            <DialogTitle>{title}</DialogTitle>
          </div>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            isLoading={isLoading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Preset for the single most common case (`window.confirm("Delete X?")`) --
// same component, fixed destructive styling + copy shape, so a call site
// only has to supply the record's name.
export interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  itemLabel: string;
  itemName?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmationDialog({
  isOpen,
  itemLabel,
  itemName,
  isLoading = false,
  onConfirm,
  onCancel,
}: DeleteConfirmationDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={`Delete ${itemLabel}?`}
      description={
        itemName
          ? `"${itemName}" will be permanently deleted. This action cannot be undone.`
          : "This action cannot be undone."
      }
      confirmLabel="Delete"
      isDestructive
      isLoading={isLoading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
