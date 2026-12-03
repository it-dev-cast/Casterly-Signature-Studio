import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/design-system/components/ui/input";
import { Label } from "@/design-system/components/ui/label";
import { Textarea } from "@/design-system/components/ui/textarea";

/**
 * Form fields that work with react-hook-form's register() (they forward
 * the ref) and match Renew's labelled-field look.
 */
interface FieldShellProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, required, hint, error, className, children }: FieldShellProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-slate-700 dark:text-gray-300">
        {label}
        {required && <span className="ml-0.5 text-ruby-500" aria-hidden="true">*</span>}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-ruby-600 dark:text-ruby-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-400 dark:text-gray-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

type BaseProps = { label: string; hint?: string; error?: string; wrapperClassName?: string };

export const TextField = forwardRef<HTMLInputElement, BaseProps & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, hint, error, wrapperClassName, id, required, className, ...rest }, ref) => {
    const auto = useId();
    const fieldId = id ?? auto;
    return (
      <FieldShell id={fieldId} label={label} required={required} hint={hint} error={error} className={wrapperClassName}>
        <Input
          ref={ref}
          id={fieldId}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, error, hint)}
          className={cn(error && "border-ruby-400 focus-visible:ring-ruby-500/30", className)}
          {...rest}
        />
      </FieldShell>
    );
  }
);
TextField.displayName = "TextField";

export const TextAreaField = forwardRef<HTMLTextAreaElement, BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ label, hint, error, wrapperClassName, id, required, className, ...rest }, ref) => {
    const auto = useId();
    const fieldId = id ?? auto;
    return (
      <FieldShell id={fieldId} label={label} required={required} hint={hint} error={error} className={wrapperClassName}>
        <Textarea
          ref={ref}
          id={fieldId}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, error, hint)}
          className={cn(error && "border-ruby-400", className)}
          {...rest}
        />
      </FieldShell>
    );
  }
);
TextAreaField.displayName = "TextAreaField";

export interface Option {
  value: string;
  label: string;
}

export const SelectField = forwardRef<
  HTMLSelectElement,
  BaseProps & SelectHTMLAttributes<HTMLSelectElement> & { options: Option[]; placeholder?: string }
>(({ label, hint, error, wrapperClassName, id, required, className, options, placeholder, ...rest }, ref) => {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell id={fieldId} label={label} required={required} hint={hint} error={error} className={wrapperClassName}>
      <select
        ref={ref}
        id={fieldId}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(
          "flex h-9 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] px-3 py-1.5 text-sm text-slate-900 shadow-sm transition-colors focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100",
          error && "border-ruby-400",
          className
        )}
        {...rest}
      >
        <option value="">{placeholder ?? "Select…"}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
});
SelectField.displayName = "SelectField";

/** Group of fields laid out in a responsive two-column grid. */
export function FieldGrid({ children, title, description }: { children: ReactNode; title?: string; description?: string }) {
  return (
    <fieldset className="space-y-3">
      {title && (
        <legend className="mb-1">
          <span className="text-sm font-semibold text-slate-900 dark:text-gray-100">{title}</span>
          {description && <span className="mt-0.5 block text-xs text-slate-500 dark:text-gray-400">{description}</span>}
        </legend>
      )}
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
