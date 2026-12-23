import { Eye, EyeOff, LogIn } from 'lucide-react'
import { AppFooter } from '../components/common/CasterlyProduct'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { CompanyBrand } from '../components/common/CompanyBrand'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/Field'
import { Alert } from '../components/ui/States'
import { homePathFor, useAuth } from '../hooks/useAuth'
import { startCoreSignIn } from '../lib/coreSso'
import { authApi } from '../services/api'
import type { AuthOptions, User } from '../types/api'
import { friendlyError } from '../utils/errors'
import { isEmail } from '../utils/validation'

// If the server cannot say, offer the email form (the server still refuses it when it is switched off).
const FALLBACK_OPTIONS: AuthOptions = { core_sso_enabled: false, core_login_url: null, core_app_code: 'SIGNATURE', local_login_enabled: true }

/** Only return to a page the user is allowed to see. */
export function landingPath(user: User, from: string | null | undefined): string {
  const home = homePathFor(user)
  return from && from.startsWith(home.split('/').slice(0, 2).join('/')) ? from : home
}

export function LoginPage() {
  const { status, user, notice, login, clearNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [options, setOptions] = useState<AuthOptions | null>(null)
  const [redirecting, setRedirecting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(() => authApi.options())
      .then((o) => !cancelled && setOptions(o ?? FALLBACK_OPTIONS))
      .catch(() => !cancelled && setOptions(FALLBACK_OPTIONS))
    return () => {
      cancelled = true
    }
  }, [])

  if (status === 'authenticated' && user) return <Navigate to={homePathFor(user)} replace />

  const from = (location.state as { from?: string } | null)?.from ?? null
  const coreSso = Boolean(options?.core_sso_enabled)
  const localLogin = options?.local_login_enabled ?? false

  async function signInWithCore() {
    if (!options) return
    clearNotice()
    setError(null)
    setRedirecting(true)
    try {
      await startCoreSignIn(options, from)
    } catch (err) {
      setError(friendlyError(err, 'Sign-in with Nexus Core is not available.'))
      setRedirecting(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    clearNotice()
    if (!isEmail(email)) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    setError(null)
    setSubmitting(true)
    try {
      const signedIn = await login(email.trim(), password)
      navigate(landingPath(signedIn, from), { replace: true })
    } catch (err) {
      setError(friendlyError(err, 'Unable to sign in. Please try again.'))
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <CompanyBrand variant="login" />
          <h1 className="mt-5 text-xl font-semibold text-slate-900">Sign in to Signature Studio</h1>
          <p className="mt-1 text-sm text-slate-500">Manage company email signatures and banners.</p>
        </div>

        <div className="relative space-y-5 overflow-hidden rounded-2xl border border-slate-200 bg-card p-6 pt-7 shadow-sm">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-linear-to-r from-primary-600 via-primary-400 to-brand-lime" aria-hidden="true" />
          {notice && <Alert tone="warning">{notice}</Alert>}
          {error && <Alert>{error}</Alert>}

          {coreSso && (
            <div className="space-y-2">
              <Button type="button" className="w-full" onClick={signInWithCore} loading={redirecting}
                icon={<LogIn className="h-4 w-4" aria-hidden="true" />}>
                Sign in with Nexus Core
              </Button>
              <p className="text-center text-xs text-slate-500">Use your Casterly Nexus Core account.</p>
            </div>
          )}

          {coreSso && localLogin && (
            <div className="flex items-center gap-3 text-xs text-slate-400" aria-hidden="true">
              <span className="h-px flex-1 bg-slate-200" />
              or with email and password
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          )}

          {localLogin && (
            <form autoComplete="off" onSubmit={submit} noValidate className="space-y-5">
              <TextField label="Email" type="email" autoComplete="off" value={email} onChange={setEmail} required autoFocus={!coreSso} />
              <div className="relative">
                <TextField
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={setPassword}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2 top-[34px] rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button type="submit" variant={coreSso ? 'secondary' : 'primary'} className="w-full" loading={submitting}>
                Sign in
              </Button>
            </form>
          )}

          {options && !coreSso && !localLogin && (
            <Alert>Sign-in is not available right now. Contact your administrator.</Alert>
          )}
        </div>
        <AppFooter className="mt-6" />
      </div>
    </div>
  )
}
