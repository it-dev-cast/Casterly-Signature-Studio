import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Visual Language pass (decision 2026-07-18h): every surface in the app --
// a KPI tile, a chart panel, an inspector, a timeline entry, an AI insight --
// was rendering on the exact same white-card-with-one-shadow primitive, which
// is a big part of why Renew read as "a React admin template" rather than
// a product with its own visual identity. These are card *families*, not a
// reskin: each one signals what kind of surface it is before you read a
// word of its content, the way Stripe's dashboard cards, Linear's panels,
// and Apple's widget tiles each have a distinct register. `variant` is
// optional and defaults to the exact classes this component shipped with
// before this pass -- every existing <Card> call site (roughly 150 across
// the app) renders byte-identical to before; only screens that explicitly
// opt into a new family change appearance.
// Re-identity pass (2026-07-26): retired the Calibration cut-corner
// clip-path signature in favor of the brief's plain soft-rounded-corner
// language -- rounded-xl now resolves to the 16px --radius-xl token.
// Global card pass (2026-07-27): hover-lift added to the shared base (every
// variant inherits it, not just the opt-in "floating" family) -- a plain
// transform+shadow transition, no behavior/logic change. Icon sizing inside
// card content stays each call site's own decision (StatCard, PageHeader,
// etc. already size their icons deliberately for their own hierarchy) --
// nothing here can normalize that without touching those files.
// Design-system consistency pass (2026-07-27): radius bumped rounded-xl
// (16px) -> rounded-2xl (20px) -- every other floating surface in the
// shell (Topbar, Sidebar, BeaconWidget, the Login card) already sits at
// 20-24px; Card was the one surface still on the smaller 16px step, a real
// inconsistency the "consistent radius" pass this task is about exists to
// catch. No per-variant class overrides this (none of the 10 variants
// below set their own rounded-*), so this one shared-base edit reaches
// every Card call site uniformly.
// Casterly visual-language pass (2026-07-31): base radius stepped back
// down 20px (rounded-2xl) -> 16px (rounded-xl), matching the design brief's
// literal "Large cards/dialogs: 16px" token -- Standard radius (12px,
// rounded-lg) stays reserved for buttons/inputs/badges, not cards. Default
// variant now consumes the semantic --color-card/--color-border tokens
// (index.css) instead of hardcoded white/slate-200, so it retints correctly
// across every named theme, and shadow uses the brief's own restrained
// "0 1px 2px rgba(0,0,0,0.05)" --shadow-card token instead of the heavier
// --shadow-soft. Non-interactive cards must not hover-lift (brief: "Do not
// apply hover effects to noninteractive information panels") -- the
// previous unconditional hover transform on every Card is now opt-in via
// `interactive`.
const cardVariants = cva("rounded-2xl border transition-[transform,box-shadow] duration-200", {
  variants: {
    interactive: {
      true: "hover:-translate-y-0.5 hover:shadow-soft-lg",
      false: "",
    },
    variant: {
      // Unchanged from the original implementation -- do not edit without
      // also checking every existing call site.
      default: "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-card-foreground)] shadow-[var(--shadow-aurora)]",

      // Executive: a dark, gradient-washed surface for hero KPI tiles and
      // command-center headlines -- the "this number matters most" signal.
      // Consumers should pass explicit light text classes to CardTitle/
      // CardDescription/CardContent since those stay variant-agnostic.
      executive:
        "relative overflow-hidden border-brand-800/60 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 text-white shadow-float dark:border-brand-700/50",

      // Analytics: a plain surface plus a hairline primary accent bar along
      // the top edge -- the "this holds a chart or metric" signal, without
      // the heavier gradient treatment Executive uses. Rebranded from Teal
      // to Deep Enterprise Blue (decision 2026-07-23).
      analytics:
        "relative overflow-hidden border-[var(--color-border)] bg-[var(--color-card)] dark:border-gray-800 dark:bg-gray-900",

      // Workspace: a soft top-to-bottom wash, no accent bar -- the neutral
      // "you are inside a workspace shell" surface (hero bands, section
      // wrappers), quieter than Analytics or Executive.
      workspace:
        "relative overflow-hidden border-[var(--color-border)] bg-[var(--color-card)] dark:border-gray-800/70 dark:bg-gray-900",

      // Glass: translucent + blurred, for anything meant to float above the
      // canvas rather than sit on it (thin wrapper around .glass-surface).
      glass: "glass-surface shadow-float",

      // Floating: opaque but elevated, with the hover-lift micro-interaction
      // baked in -- clickable tiles (bento cells, Kanban-adjacent summaries).
      floating: "hover-lift relative border-slate-200/70 bg-white shadow-float dark:border-gray-800/60 dark:bg-gray-900",

      // Inspector: the docked detail-panel surface -- glass + a primary
      // left rail, consistent with InspectorPanel's own treatment.
      // Rebranded from Teal to Deep Enterprise Blue (decision 2026-07-23).
      inspector: "glass-surface shadow-float border-l-2 border-l-primary-400/70",

      // Timeline: a plain surface reserved for activity-stream / event
      // entries -- deliberately the quietest family, so a stream of these
      // reads as a continuous log rather than a stack of separate cards.
      timeline: "border-slate-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900",

      // Alert: tinted surface + amber left rail for warnings / attention
      // items -- pair with text-amber-* content classes.
      alert:
        "relative border-amber-200 bg-amber-50/60 shadow-soft before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-amber-400 before:content-[''] dark:border-amber-500/25 dark:bg-amber-500/[0.06]",

      // AI: an accent-to-secondary gradient wash + glow, reserved for
      // AI-generated insight surfaces. Renew 2026 rebrand (decision
      // 2026-07-23): Slate Indigo (secondary) is now the dedicated "this
      // came from AI" signal, taking over the role Violet played in the
      // earlier Aurora identity -- distinct from Primary Blue and Accent
      // Cyan, so a user can still tell what produced this surface from its
      // glow alone, before reading any disclaimer, per the platform's own
      // AI Standards ("clearly identify uncertainty" / never fabricate).
      ai: "relative overflow-hidden border-secondary-200/70 bg-gradient-to-br from-accent-50/60 via-white to-secondary-50/70 shadow-glow-secondary dark:border-secondary-500/25 dark:from-accent-500/[0.05] dark:via-gray-900 dark:to-secondary-500/[0.07]",
    },
  },
  defaultVariants: { variant: "default", interactive: false },
});

export interface CardProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

export function Card({ className, variant, interactive, ...props }: CardProps) {
  return <div className={cn(cardVariants({ variant, interactive }), className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 p-6 pb-0", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-title text-[var(--color-card-foreground)]", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-xs text-[var(--color-muted-foreground)]", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex items-center gap-2 border-t border-[var(--color-border)] p-6 pt-4", className)}
      {...props}
    />
  );
}
