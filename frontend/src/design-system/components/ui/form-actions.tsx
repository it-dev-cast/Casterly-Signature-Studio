import { Button } from "@/design-system/components/ui/button";
import { cn } from "@/lib/utils";

// Shared UI component pass (Master Data module review): the
// Cancel/Save(/Reset) button row at the bottom of a form was duplicated,
// nearly verbatim, at the bottom of every create/edit modal in the app
// (MasterDataPage's own MasterItemFormModal being one more instance before
// this pass). Same Button component, same `flex justify-end gap-2` layout
// every screen already used -- just no longer copy-pasted per form.
export interface FormActionsProps {
  onCancel: () => void;
  onReset?: () => void;
  cancelLabel?: string;
  resetLabel?: string;
  saveLabel?: string;
  isSaving?: boolean;
  saveDisabled?: boolean;
  className?: string;
}

export function FormActions({
  onCancel,
  onReset,
  cancelLabel = "Cancel",
  resetLabel = "Reset",
  saveLabel = "Save",
  isSaving = false,
  saveDisabled = false,
  className,
}: FormActionsProps) {
  return (
    <div className={cn("flex justify-end gap-2 pt-2", className)}>
      {onReset && (
        <Button type="button" variant="ghost" onClick={onReset} disabled={isSaving}>
          {resetLabel}
        </Button>
      )}
      <Button type="button" variant="secondary" onClick={onCancel} disabled={isSaving}>
        {cancelLabel}
      </Button>
      <Button type="submit" isLoading={isSaving} disabled={saveDisabled}>
        {saveLabel}
      </Button>
    </div>
  );
}
