/**
 * Theme from Nexus Core (03 Dec 2026): colours come from Core for every Nexus app.
 *
 * Core sends tokens such as "color.primary-600" -> CSS variable --color-primary-600 (Tailwind 4
 * colour variables). Signature Studio uses the same design-system token names as Core and Renew,
 * so every token applies directly. If Core is unreachable the built-in colours in index.css stay.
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

export function toCssVariable(tokenKey: string): string {
  return `--${tokenKey.replace('.', '-')}`
}

/** CSS variables for a Core theme. Signature Studio uses the shared design-system names, so tokens apply as-is. */
export function themeVariables(theme: CoreTheme): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [key, token] of Object.entries(theme.tokens)) vars[toCssVariable(key)] = token.light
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
