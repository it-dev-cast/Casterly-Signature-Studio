
/**
 * Renew's coloured icon tiles (copied from Renew's AppSidebar), shared by the
 * sidebar, Home cards and page headers so each screen has one colour
 * everywhere it appears.
 */
export type Hue = { idle: string; active: string; rail: string };
export const HUES: Record<string, Hue> = {
  sky: { idle: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300", active: "bg-sky-500 text-white shadow-[0_4px_12px_-4px_rgb(14_165_233/0.7)]", rail: "text-sky-600 dark:text-sky-300" },
  violet: { idle: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300", active: "bg-violet-500 text-white shadow-[0_4px_12px_-4px_rgb(139_92_246/0.7)]", rail: "text-violet-600 dark:text-violet-300" },
  emerald: { idle: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", active: "bg-emerald-500 text-white shadow-[0_4px_12px_-4px_rgb(16_185_129/0.7)]", rail: "text-emerald-600 dark:text-emerald-300" },
  orange: { idle: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300", active: "bg-orange-500 text-white shadow-[0_4px_12px_-4px_rgb(249_115_22/0.7)]", rail: "text-orange-600 dark:text-orange-300" },
  cyan: { idle: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300", active: "bg-cyan-500 text-white shadow-[0_4px_12px_-4px_rgb(6_182_212/0.7)]", rail: "text-cyan-600 dark:text-cyan-300" },
  green: { idle: "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-300", active: "bg-green-500 text-white shadow-[0_4px_12px_-4px_rgb(34_197_94/0.7)]", rail: "text-green-600 dark:text-green-300" },
  amber: { idle: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", active: "bg-amber-500 text-white shadow-[0_4px_12px_-4px_rgb(245_158_11/0.7)]", rail: "text-amber-600 dark:text-amber-300" },
  rose: { idle: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300", active: "bg-rose-500 text-white shadow-[0_4px_12px_-4px_rgb(244_63_94/0.7)]", rail: "text-rose-600 dark:text-rose-300" },
  teal: { idle: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300", active: "bg-teal-500 text-white shadow-[0_4px_12px_-4px_rgb(20_184_166/0.7)]", rail: "text-teal-600 dark:text-teal-300" },
  pink: { idle: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300", active: "bg-pink-500 text-white shadow-[0_4px_12px_-4px_rgb(236_72_153/0.7)]", rail: "text-pink-600 dark:text-pink-300" },
  indigo: { idle: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300", active: "bg-indigo-500 text-white shadow-[0_4px_12px_-4px_rgb(99_102_241/0.7)]", rail: "text-indigo-600 dark:text-indigo-300" },
  red: { idle: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300", active: "bg-red-500 text-white shadow-[0_4px_12px_-4px_rgb(239_68_68/0.7)]", rail: "text-red-600 dark:text-red-300" },
  purple: { idle: "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300", active: "bg-purple-500 text-white shadow-[0_4px_12px_-4px_rgb(168_85_247/0.7)]", rail: "text-purple-600 dark:text-purple-300" },
  slate: { idle: "bg-slate-200/80 text-slate-600 dark:bg-white/[0.08] dark:text-gray-300", active: "bg-slate-600 text-white shadow-[0_4px_12px_-4px_rgb(71_85_105/0.7)]", rail: "text-slate-600 dark:text-gray-300" },
  fuchsia: { idle: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-300", active: "bg-fuchsia-500 text-white shadow-[0_4px_12px_-4px_rgb(217_70_239/0.7)]", rail: "text-fuchsia-600 dark:text-fuchsia-300" },
  blue: { idle: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300", active: "bg-blue-500 text-white shadow-[0_4px_12px_-4px_rgb(59_130_246/0.7)]", rail: "text-blue-600 dark:text-blue-300" },
  lime: { idle: "bg-lime-100 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300", active: "bg-lime-600 text-white shadow-[0_4px_12px_-4px_rgb(101_163_13/0.7)]", rail: "text-lime-700 dark:text-lime-300" },
};

export type HueName = keyof typeof HUES;

/** Sidebar section -> colour of its icon tiles (Signature Studio sections). */
export const SECTION_HUE: Record<string, HueName> = {
  Overview: "sky",
  Manage: "violet",
  Administration: "slate",
  "My workspace": "sky",
};

export function hueFor(item: { hue?: HueName; section: string }): Hue {
  return HUES[item.hue ?? SECTION_HUE[item.section] ?? "slate"];
}

export function sectionHue(section: string): Hue {
  return HUES[SECTION_HUE[section] ?? "slate"];
}
