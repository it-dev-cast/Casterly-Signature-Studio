import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyCoreTheme, themeVariables, type CoreTheme } from '../services/coreTheme'
import * as api from '../services/api'
import { ApiError } from '../services/http'
import { tokenStorage } from '../services/tokenStorage'
import { adminUser, renderApp } from './utils'

vi.mock('../services/api', async () => (await import('./apiMock')).apiMockFactory())
const mocked = vi.mocked(api, true)

const SSO = { core_sso_enabled: true, core_login_url: 'https://core.test/auth/login', core_app_code: 'SIGNATURE', local_login_enabled: true }
const overview = {
  stats: { total_employees: 0, active_employees: 0, draft_banners: 0, signature_templates: 0, has_published_banner: false },
  current_banner: null,
  active_template: null,
}

beforeEach(() => {
  mocked.overviewApi.get.mockResolvedValue(overview)
})

describe('Sign in with Nexus Core', () => {
  it('shows the Core button and the email form while local login is on', async () => {
    mocked.authApi.options.mockResolvedValue(SSO)
    renderApp('/login')
    expect(await screen.findByRole('button', { name: /sign in with nexus core/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
  })

  it('hides the email form when local login is switched off', async () => {
    mocked.authApi.options.mockResolvedValue({ ...SSO, local_login_enabled: false })
    renderApp('/login')
    expect(await screen.findByRole('button', { name: /sign in with nexus core/i })).toBeInTheDocument()
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument()
  })

  it('sends the browser to Core with PKCE', async () => {
    mocked.authApi.options.mockResolvedValue(SSO)
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, origin: 'https://sig.test' })
    renderApp('/login')
    await userEvent.setup().click(await screen.findByRole('button', { name: /sign in with nexus core/i }))
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    const url = new URL(assign.mock.calls[0]![0] as string)
    expect(url.origin + url.pathname).toBe('https://core.test/auth/login')
    expect(url.searchParams.get('app')).toBe('SIGNATURE')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('redirect_uri')).toBe('https://sig.test/sso/callback')
    expect(JSON.parse(sessionStorage.getItem('sigstudio.coreSso')!).state).toBe(url.searchParams.get('state'))
    vi.unstubAllGlobals()
  })

  it('finishes the sign-in on the callback page', async () => {
    sessionStorage.setItem('sigstudio.coreSso', JSON.stringify({ verifier: 'v'.repeat(64), state: 'st1', returnTo: '' }))
    mocked.authApi.ssoExchange.mockResolvedValue({
      user: adminUser, employee: null, access_token: 'core-tok', token_type: 'bearer', expires_at: '2030-01-01T00:00:00Z',
    })
    renderApp('/sso/callback?code=abc12345&state=st1')
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(mocked.authApi.ssoExchange).toHaveBeenCalledWith(expect.objectContaining({ code: 'abc12345', code_verifier: 'v'.repeat(64) }))
    expect(tokenStorage.get()).toBe('core-tok')
    expect(sessionStorage.getItem('sigstudio.coreSso')).toBeNull()
  })

  it('refuses a callback whose state does not match', async () => {
    sessionStorage.setItem('sigstudio.coreSso', JSON.stringify({ verifier: 'v'.repeat(64), state: 'st1', returnTo: '' }))
    renderApp('/sso/callback?code=abc12345&state=other')
    expect(await screen.findByRole('alert')).toHaveTextContent(/not valid any more/i)
    expect(mocked.authApi.ssoExchange).not.toHaveBeenCalled()
  })

  it('shows Core’s refusal (no Signature Studio role)', async () => {
    sessionStorage.setItem('sigstudio.coreSso', JSON.stringify({ verifier: 'v'.repeat(64), state: 'st1', returnTo: '' }))
    mocked.authApi.ssoExchange.mockRejectedValue(new ApiError(403, 'NO_APP_ROLE', 'You have no Signature Studio role yet.'))
    renderApp('/sso/callback?code=abc12345&state=st1')
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no Signature Studio role yet.')
  })
})

describe('Theme from Nexus Core', () => {
  const theme: CoreTheme = {
    id: 1, name: 'Casterly', version: 4,
    tokens: {
      'color.primary-600': { group: 'color', light: '#5e8a0e', dark: '#8fbf1f' },
      'color.primary-700': { group: 'color', light: '#4b700b', dark: null },
      'color.brand-600': { group: 'color', light: '#3d3777', dark: null },
      'color.slate-200': { group: 'color', light: '#e2e4ef', dark: null },
      'color.card': { group: 'color', light: '#ffffff', dark: '#12123a' },
      'font.sans': { group: 'typography', light: 'Poppins, sans-serif', dark: null },
    },
  }

  it('uses Core tokens as-is (same names as the shared design system)', () => {
    const vars = themeVariables(theme)
    expect(vars['--color-primary-600']).toBe('#5e8a0e')
    expect(vars['--color-primary-700']).toBe('#4b700b')
    expect(vars['--color-brand-600']).toBe('#3d3777')
    expect(vars['--color-slate-200']).toBe('#e2e4ef')
    expect(vars['--color-card']).toBe('#ffffff')
    expect(vars['--font-sans']).toBe('Poppins, sans-serif')
  })

  it('applies the variables to the page', () => {
    applyCoreTheme(theme)
    expect(document.documentElement.style.getPropertyValue('--color-primary-600')).toBe('#5e8a0e')
    expect(document.documentElement.dataset.coreTheme).toBe('1-v4')
  })
})
