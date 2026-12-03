/**
 * Theme from Nexus Core (03 Dec 2026): colours come from Core for every Nexus app.
 *
 * Core sends tokens such as "color.primary-600" -> CSS variable --color-primary-600 (Tailwind 4
 * colour variables). Signature Studio's own colour names are pointed at Core's equivalents below,
 * so every screen follows Core's theme. If Core is unreachable the built-in colours in index.css stay.
 */
import { request } from './http'

export interface CoreThemeToken {
  group: string
  light: string
  dark: string | null
}

export interface CoreTheme {
  id: number
  name: string
  version: number
  tokens: Record<string, CoreThemeToken>
}

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']

/** Signature Studio name -> Core token key. Core's "primary" is the action colour. */
export const ALIASES: Record<string, string> = {
  ...Object.fromEntries(SHADES.map((s) => [`color.brand-${s}`, `color.primary-${s}`])),
  'color.brand-hover': 'color.primary-700',
  'color.surface': 'color.card',
  'color.lime-accent': 'color.brand-lime',
}

export function toCssVariable(tokenKey: string): string {
  return `--${tokenKey.replace('.', '-')}`
}

/** Variables to set, in order: Core's own tokens, then Signature Studio's names pointing at them. */
export function themeVariables(theme: CoreTheme): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [key, token] of Object.entries(theme.tokens)) {
    // Core's "brand" palette is Core's sidebar purple; here "brand" means the action colour (aliases below).
    if (key.startsWith('color.brand-') && key !== 'color.brand-lime') continue
    vars[toCssVariable(key)] = token.light
  }
  for (const [ours, core] of Object.entries(ALIASES)) {
    const token = theme.tokens[core]
    if (token) vars[toCssVariable(ours)] = token.light
  }
  return vars
}

export function applyCoreTheme(theme: CoreTheme, root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(themeVariables(theme))) root.style.setProperty(name, value)
  root.dataset.coreTheme = `${theme.id}-v${theme.version}`
}

export async function loadCoreTheme(): Promise<void> {
  try {
    const res = await request<{ source: string; theme: CoreTheme | null }>('/api/theme')
    if (res.theme) applyCoreTheme(res.theme)
  } catch {
    // Keep the built-in colours.
  }
}
