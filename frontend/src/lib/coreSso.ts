/**
 * Sign-in through Nexus Core (authorization code + PKCE S256), same as Renew.
 *
 * startCoreSignIn() keeps a random verifier and state in sessionStorage (this tab only) and sends
 * the browser to Core's /login?app=SIGNATURE. Core signs the person in and returns to
 * /sso/callback?code=...&state=..., where readCoreCallback() checks the state and hands back the
 * verifier for the backend exchange (POST /api/auth/sso/exchange).
 */
import type { AuthOptions } from '../types/api'

const STORAGE_KEY = 'sigstudio.coreSso'
export const SSO_CALLBACK_PATH = 'sso/callback'

interface PendingSignIn {
  verifier: string
  state: string
  returnTo: string
}

function base64Url(bytes: Uint8Array): string {
  let text = ''
  bytes.forEach((byte) => {
    text += String.fromCharCode(byte)
  })
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomToken(byteCount: number): string {
  const bytes = new Uint8Array(byteCount)
  crypto.getRandomValues(bytes)
  return base64Url(bytes)
}

async function s256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return base64Url(new Uint8Array(digest))
}

/** The address Core returns to; must sit under Signature Studio's Base URL in Core. */
export function coreRedirectUri(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}${SSO_CALLBACK_PATH}`
}

/** Only same-site paths (blocks //evil.com style redirects). */
export function safeReturnPath(value: string | null | undefined): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}

export async function startCoreSignIn(options: AuthOptions, returnTo: string | null): Promise<void> {
  if (!options.core_login_url) throw new Error('Sign-in with Nexus Core is not available.')
  const pending: PendingSignIn = {
    verifier: randomToken(48),
    state: randomToken(24),
    returnTo: safeReturnPath(returnTo) ?? '',
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending))
  const url = new URL(options.core_login_url)
  url.searchParams.set('app', options.core_app_code)
  url.searchParams.set('redirect_uri', coreRedirectUri())
  url.searchParams.set('code_challenge', await s256(pending.verifier))
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('state', pending.state)
  window.location.assign(url.toString())
}

/** Reads and clears the pending sign-in; null if missing or the state does not match. */
export function readCoreCallback(state: string | null): PendingSignIn | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (!raw || !state) return null
  try {
    const pending = JSON.parse(raw) as PendingSignIn
    return pending.state === state && pending.verifier ? pending : null
  } catch {
    return null
  }
}
