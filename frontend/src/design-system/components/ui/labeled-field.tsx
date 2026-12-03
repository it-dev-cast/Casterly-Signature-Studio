import { ComponentType, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useId } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/design-system/components/ui/label";
import { Input } from "@/design-system/components/ui/input";
import { Textarea } from "@/design-system/components/ui/textarea";
import { Checkbox } from "@/design-system/components/ui/checkbox";

// Design-system replacement for the legacy components/ui/FormField.tsx's
// simple controlled-value fields (TextField/SelectField/TextAreaField/
// DateField/CheckboxField). Deliberately plain controlled inputs (native
// <select>, not Radix Select) rather than react-hook-form -- most existing
// screens manage each field with its own useState, and migrating them onto
// full RHF+zod is a separate, larger effort than the visual restyle this
// pass is doing. New forms that want full validation/error-message
// wiring should use design-system/components/ui/form.tsx (react-hook-form)
// instead, as the Dashboard's "Quick Add Asset" dialog does.
function slugify(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// UX audit (decision 2026-07-19a): a required field's `required` attribute
// enforces browser-level validation, but gave the user no *visual* signal
// until they tried to submit and got a native "please fill this out"
// tooltip -- "Clear required indicators" is called out explicitly in
// enterprise form-design standards. Every Labeled* field below now renders
// a small teal asterisk next to the label whenever `required` is true, so
// the form communicates what it needs before the user starts typing, not
// after a failed submit.
function FieldLabel({ label, required, htmlFor }: { label: string; required?: boolean; htmlFor: string }) {
  return (
    <Label htmlFor={htmlFor} className="mb-1.5 block">
      {label}
      {required && (
        // Mandatory-field audit (2026-09-01): red, not primary-blue -- a
        // required-field marker needs to read as "attention," the same
        // semantic register as this form's own error text
        // (text-ruby-600/400 below), not the brand action color used for
        // buttons/links/active-nav. Applies everywhere `required` is
        // already passed to a Labeled* field, no per-screen change needed.
        <span className="ml-0.5 text-ruby-600 dark:text-ruby-400" aria-hidden="true">
          *
        </span>
      )}
    </Label>
  );
}

interface LabeledInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  // Task #64 (Login redesign): Login was the one screen in the platform
  // using raw <input> elements with a hand-rolled leading icon + trailing
  // icon-button (password show/hide), which is why it had never been
  // migrated onto this shared field. Added here -- instead of leaving
  // Login as a one-off -- so any future field needing the same treatment
  // (icon-prefixed input, a trailing action button) gets it from the one
  // reusable component. Both optional and additive; every existing caller
  // is unaffected.
  error?: string;
  icon?: ComponentType<{ className?: string }>;
  endAdornment?: ReactNode;
}

export function LabeledInput({ label, hint, error, icon: Icon, endAdornment, id, required, className, ...rest }: LabeledInputProps) {
  const autoId = useId();
  const fieldId = id ?? `${slugify(label)}-${autoId}`;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div>
      <FieldLabel label={label} required={required} htmlFor={fieldId} />
      <div className={Icon || endAdornment ? "relative" : undefined}>
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        )}
        <Input
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            Icon && "pl-10",
            endAdornment && "pr-10",
            error && "border-ruby-400 focus:border-ruby-500 focus:ring-4 focus:ring-ruby-500/10 dark:border-ruby-500/60",
            className
          )}
          {...rest}
        />
        {endAdornment && <div className="absolute right-3 top-1/2 -translate-y-1/2">{endAdornment}</div>}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-ruby-600 dark:text-ruby-400">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{hint}</p>
      )}
    </div>
  );
}

interface LabeledTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}

export function LabeledTextarea({ label, hint, id, required, ...rest }: LabeledTextareaProps) {
  const autoId = useId();
  const fieldId = id ?? `${slugify(label)}-${autoId}`;
  return (
    <div>
      <FieldLabel label={label} required={required} htmlFor={fieldId} />
      <Textarea id={fieldId} rows={3} required={required} {...rest} />
      {hint && <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{hint}</p>}
    </div>
  );
}

interface LabeledSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  // Inline Validation pass (ui-ux-pro-max Forms guideline: "validate on
  // blur, not submit-only" -- second-opinion audit, this task): mirrors
  // LabeledInput's own `error` prop exactly (same aria-invalid/aria-
  // describedby wiring, same red message swapped in for `hint`). Optional
  // and additive -- every existing caller that never passes `error`
  // renders byte-identical to before.
  error?: string;
  // Toolbar alignment fix (2026-07-31): LabeledSelect's default layout
  // stacks the label above the control -- correct for a vertical form
  // field, but when the same component is dropped into a single-row
  // filter toolbar (SearchFilterBar's `filters` slot, next to the search
  // box) the stacked label pushed the control down, so it never lined up
  // with the search input beside it. `inline` renders label + control as
  // one horizontal, vertically centered row instead -- opt-in and additive,
  // every existing vertical-form caller that omits it is unaffected.
  inline?: boolean;
}

export function LabeledSelect({
  label,
  hint,
  error,
  id,
  options,
  placeholder,
  className,
  required,
  inline,
  ...rest
}: LabeledSelectProps) {
  const autoId = useId();
  const fieldId = id ?? `${slugify(label)}-${autoId}`;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div className={inline ? "flex items-center gap-2" : undefined}>
      {inline ? (
        <Label htmlFor={fieldId} className="shrink-0 whitespace-nowrap text-slate-600 dark:text-gray-300">
          {label}
        </Label>
      ) : (
        <FieldLabel label={label} required={required} htmlFor={fieldId} />
      )}
      <select
        id={fieldId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className={cn(
          // Design-system consistency pass (2026-07-27): same widened
          // 4px/10% "premium focus glow" as Input.tsx -- see that file's
          // comment.
          "flex h-9 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] px-3 py-1.5 text-sm text-slate-900 shadow-sm transition-colors focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100",
          inline && "w-auto min-w-[160px]",
          error && "border-ruby-400 focus:border-ruby-500 focus:ring-4 focus:ring-ruby-500/10 dark:border-ruby-500/60",
          className
        )}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-ruby-600 dark:text-ruby-400">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{hint}</p>
      )}
    </div>
  );
}

interface LabeledDateProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function LabeledDate({ label, hint, id, required, ...rest }: LabeledDateProps) {
  const autoId = useId();
  const fieldId = id ?? `${slugify(label)}-${autoId}`;
  return (
    <div>
      <FieldLabel label={label} required={required} htmlFor={fieldId} />
      <Input id={fieldId} type="date" required={required} {...rest} />
      {hint && <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{hint}</p>}
    </div>
  );
}

interface LabeledCheckboxProps extends Omit<React.ComponentPropsWithoutRef<typeof Checkbox>, "onChange"> {
  label: ReactNode;
  hint?: string;
  onChange?: InputHTMLAttributes<HTMLInputElement>["onChange"];
}

export function LabeledCheckbox({ label, hint, id, onChange, onCheckedChange, ...rest }: LabeledCheckboxProps) {
  const autoId = useId();
  const inputId = id ?? `checkbox-${autoId}`;
  return (
    <div>
      <label htmlFor={inputId} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-gray-300">
        <Checkbox
          id={inputId}
          {...rest}
          onCheckedChange={(checked) => {
            onCheckedChange?.(checked);
            onChange?.({
              target: { checked: checked === true },
              currentTarget: { checked: checked === true },
            } as React.ChangeEvent<HTMLInputElement>);
          }}
        />
        {label}
      </label>
      {hint && <p className="ml-6 mt-1 text-xs text-slate-400 dark:text-gray-500">{hint}</p>}
    </div>
  );
}

// Compact, label-less variants for spreadsheet-style editable tables
// (Register & Tag, Purchase Order line items, Work Order parts) -- the
// column header in the table's own <thead> already serves as the label.
// Design Review finding ("Alignment" -- 6/10, Purchase Orders' line-item
// grid specifically): callers need to be able to right-align numeric grid
// cells (Qty, Unit Price) without losing the compact grid sizing below --
// merging via `cn` instead of a plain prop spread means a caller-supplied
// className extends these defaults instead of silently replacing them.
export function GridInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <Input className={cn("h-8 px-2 py-1.5 text-sm shadow-none", className)} {...props} />;
}

interface GridSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: string; label: string }[];
  placeholder?: string;
}

export function GridSelect({ options, placeholder, className, ...rest }: GridSelectProps) {
  return (
    <select
      className={cn(
        "flex h-9 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] px-2.5 py-1.5 text-sm text-slate-900 shadow-sm transition-colors focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100",
        className
      )}
      {...rest}
    >
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
