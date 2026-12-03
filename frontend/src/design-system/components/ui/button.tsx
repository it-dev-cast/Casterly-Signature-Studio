import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
// Slot's own prop type is generic HTMLAttributes<HTMLElement> (it clones
// onto whatever child element is passed), which doesn't declare
// `disabled` -- widened here so Button can still forward `disabled` to an
// `asChild` target that supports it (a real <button>/<input> child),
// exactly as it did before this fix.
const SlotWithDisabled = Slot as React.ForwardRefExoticComponent<
  React.HTMLAttributes<HTMLElement> & { disabled?: boolean } & React.RefAttributes<HTMLElement>
>;
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// ShadCN-pattern Button, hand-built (not copied from Flowbite). Re-identity
// pass (2026-07-26): plain rounded-lg corner (retired the Calibration
// cut-corner signature), Royal Blue primary with a neutral slate/gray
// secondary -- staying fully separate from the legacy
// `components/ui/Button.tsx` (retired -- see Task #27). `info` intentionally
// stays blue-adjacent below since that's a semantic meaning
// (informational), not the app's primary brand color; Destructive stays
// on the `ruby` token, now a direct red.
export const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap overflow-hidden rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-offset-gray-950 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          // Casterly Aurora (2026-11-20): logo-lime gradient with navy text (white
          // on lime fails contrast), same in Light and Dark.
          "bg-gradient-to-br from-[#b8e04a] to-[#8fc022] font-semibold text-[#11200a] shadow-[0_8px_20px_-10px_rgb(143_192_34/0.8)] hover:from-[#c4e85f] hover:to-[#9bcc2a]",
        secondary:
          "border border-[var(--color-input-border)] bg-white text-slate-900 shadow-sm hover:bg-slate-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800",
        outline:
          "border border-[var(--color-input-border)] bg-white text-slate-900 shadow-sm hover:bg-slate-50 dark:border-gray-700 dark:bg-transparent dark:text-gray-200 dark:hover:bg-gray-800",
        ghost: "text-slate-600 hover:bg-slate-100 dark:text-gray-300 dark:hover:bg-gray-800",
        destructive: "bg-ruby-600 text-white shadow-soft hover:bg-ruby-700 dark:bg-ruby-500 dark:hover:bg-ruby-400",
        link: "text-primary-600 underline-offset-4 hover:underline dark:text-primary-400",
        // Semantic action colors carried over from the legacy
        // components/ui/Button.tsx (decision 2026-07-17h originally) so
        // migrated screens keep the same color-coded meaning: Approve/
        // Register/Complete (success), Download (info), Upload (accent --
        // now Electric Cyan instead of the earlier Casterly-lime).
        success: "bg-emerald-600 text-white shadow-soft hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400",
        info: "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-900/50 dark:bg-blue-900/20 dark:text-blue-300 dark:hover:bg-blue-900/40",
        accent: "border border-accent-300 bg-accent-50 text-accent-800 hover:bg-accent-100 dark:border-accent-700/50 dark:bg-accent-900/20 dark:text-accent-300 dark:hover:bg-accent-900/40",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-6",
        icon: "h-9 w-9 shrink-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, isLoading, disabled, children, onPointerDown, ...props }, ref) => {
    // Bug fix (2026-07-26, found while adding the ripple below): Radix's
    // Slot (asChild's target) requires its `children` prop to resolve to
    // exactly one React element -- `React.isValidElement` is checked on the
    // raw children value, and JSX with more than one top-level expression
    // (even ones that render nothing, like `{isLoading && <Spinner/>}`)
    // always compiles to an *array*, which fails that check and throws
    // ("An error occurred in the <Slot.Slot> component"). This pre-existed
    // the ripple work (the old `{isLoading && ...}{children}` shape already
    // had this problem for every `asChild` Button in the app) -- splitting
    // the branch here so `asChild` always renders a single child, and the
    // loading spinner / ripple (which have nowhere to live on a Slot target
    // anyway, since Slot clones props onto the child rather than wrapping
    // it) only apply to the real `<button>` case.
    if (asChild) {
      return (
        <SlotWithDisabled
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          disabled={disabled || isLoading}
          onPointerDown={onPointerDown}
          {...props}
        >
          {children}
        </SlotWithDisabled>
      );
    }

    return (
      <NativeButton
        ref={ref}
        className={className}
        variant={variant}
        size={size}
        isLoading={isLoading}
        disabled={disabled}
        onPointerDown={onPointerDown}
        {...props}
      >
        {children}
      </NativeButton>
    );
  }
);
Button.displayName = "Button";

// Re-identity pass (2026-07-26): the brief's "Button ripple" micro-
// interaction -- a short-lived circular highlight expanding from the
// pointer-down point. Split into its own component (rather than an inline
// branch in Button) so its ripple state/handler only exists for the real
// `<button>` path above.
const NativeButton = React.forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "asChild"> & { onPointerDown?: React.PointerEventHandler<HTMLButtonElement> }
>(({ className, variant, size, isLoading, disabled, children, onPointerDown, ...props }, ref) => {
  const [ripples, setRipples] = React.useState<Ripple[]>([]);
  // Clear pending ripple timers when the button unmounts (no state update after unmount).
  const timers = React.useRef<number[]>([]);
  React.useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (!disabled && !isLoading) {
      const rect = e.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev, { id, x: e.clientX - rect.left - size / 2, y: e.clientY - rect.top - size / 2, size }]);
      timers.current.push(window.setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 500));
    }
    onPointerDown?.(e);
  }

  return (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || isLoading}
      onPointerDown={handlePointerDown}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="button-ripple pointer-events-none absolute rounded-full bg-white/40"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
    </button>
  );
});
NativeButton.displayName = "NativeButton";
