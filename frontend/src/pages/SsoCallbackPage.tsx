import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CompanyBrand } from '../components/common/CompanyBrand'
import { Alert, LoadingState } from '../components/ui/States'
import { useAuth } from '../hooks/useAuth'
import { coreRedirectUri, readCoreCallback } from '../lib/coreSso'
import { authApi } from '../services/api'
import { friendlyError } from '../utils/errors'
import { landingPath } from './LoginPage'

/** /sso/callback: Nexus Core sends the browser here after sign-in (?code=...&state=...). */
export function SsoCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { completeSignIn } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const code = params.get('code')
    const pending = readCoreCallback(params.get('state'))
    if (params.get('error') || !code || !pending) {
      setError(params.get('error_description') || 'This sign-in link is not valid any more. Please sign in again.')
      return
    }
    authApi
      .ssoExchange({ code, code_verifier: pending.verifier, redirect_uri: coreRedirectUri() })
      .then((res) => navigate(landingPath(completeSignIn(res), pending.returnTo || null), { replace: true }))
      .catch((err) => setError(friendlyError(err, 'Sign-in with Nexus Core failed. Please try again.')))
  }, [params, navigate, completeSignIn])

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-surface p-6 text-center shadow-sm">
        <div className="flex justify-center">
          <CompanyBrand variant="login" />
        </div>
        {error ? (
          <>
            <Alert>{error}</Alert>
            <Link to="/login" replace className="inline-block text-sm font-medium text-brand-700 hover:underline">
              Back to sign in
            </Link>
          </>
        ) : (
          <LoadingState label="Signing you in to Signature Studio…" className="py-6" />
        )}
      </div>
    </div>
  )
}
