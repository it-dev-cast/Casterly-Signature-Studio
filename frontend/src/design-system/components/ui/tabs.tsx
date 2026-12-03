import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      // min-h-9 (not h-9): a fixed height only reserves room for one row.
      // Callers that opt into wrapping (className="flex-wrap", e.g.
      // AssetActionModal's 10-tab list) wrap onto a second row that a fixed
      // height clips, overlapping the TabsContent rendered right after --
      // min-h lets the container grow to fit wrapped rows while staying
      // pixel-identical for every existing single-row TabsList.
      "flex min-h-9 w-full max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 text-slate-500 dark:bg-gray-800 dark:text-gray-400",
      className
    )}
    {...props}
  />
));
TabsList.displayName = TabsPrimitive.List.displayName;

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    // Casterly visual-language pass (2026-07-31): supersedes the 2026-07-24
    // Calibration filled-primary active tab -- the brief's own segmented-tab
    // spec asks for "active tab appears as a raised white/dark surface", the
    // standard enterprise segmented-control treatment (the tinted track is
    // TabsList's own bg-slate-100/dark:bg-gray-800 above).
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-white data-[state=active]:text-primary-700 data-[state=active]:shadow-soft dark:data-[state=active]:bg-gray-900 dark:data-[state=active]:text-primary-300",
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

export const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn("mt-3 focus-visible:outline-none", className)}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;
