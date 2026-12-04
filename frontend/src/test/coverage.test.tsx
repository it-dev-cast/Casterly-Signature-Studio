import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../services/api'
import type { AppSettings, Coverage, CoverageItem } from '../types/api'
import { adminUser, renderApp } from './utils'

vi.mock('../services/api', async () => (await import('./apiMock')).apiMockFactory())
const mocked = vi.mocked(api, true)

const item = (over: Partial<CoverageItem>): CoverageItem => ({
  employee_id: 1, full_name: 'Asha K', email: 'asha@casterly.com', designation: 'HR', department: 'HR',
  status: 'working', outlook: 'Outlook on the web / new Outlook', last_inserted_at: '2026-12-03T10:00:00Z',
  last_seen_at: '2026-12-03T10:00:00Z', last_detail: null, classic_installed_at: null, ...over,
})

const coverage: Coverage = {
  items: [
    item({}),
    item({ employee_id: 2, full_name: 'Ravi M', email: 'ravi@casterly.com', status: 'not_set_up', outlook: null,
           last_inserted_at: null, last_seen_at: null }),
    item({ employee_id: 3, full_name: 'Zed Q', email: 'zed@casterly.com', status: 'error', outlook: 'Outlook for iPhone',
           last_detail: 'No Casterly signature for zed@casterly.com (HTTP 404)' }),
  ],
  counts: { working: 1, not_recent: 0, kept_own: 0, error: 1, not_set_up: 1 },
  total: 3, stale_after_days: 7, deployed_for_everyone: false, disable_outlook_signature: false,
}

beforeEach(() => {
  mocked.authApi.me.mockResolvedValue({ user: adminUser, employee: null })
  mocked.signaturesApi.coverage.mockResolvedValue(coverage)
})

describe('Outlook Coverage', () => {
  it('lists employees who need attention first, with the reason', async () => {
    localStorage.setItem('sigstudio.sidebar.collapsed', '0')
    renderApp('/admin/coverage', { token: 'tok' })
    expect(await screen.findByRole('heading', { name: 'Outlook Coverage' })).toBeInTheDocument()
    expect(await screen.findByText('1 / 3')).toBeInTheDocument()
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2) // "Needs attention": not set up + problem
    expect(within(rows[0]).getByText('Ravi M')).toBeInTheDocument()
    expect(within(rows[0]).getByText('No automatic signature yet.')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/HTTP 404/)).toBeInTheDocument()
    expect(screen.getByText(/not yet marked as installed for everyone/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Outlook Coverage' })).toBeInTheDocument() // in the sidebar
  })

  it('shows everyone and filters by search', async () => {
    renderApp('/admin/coverage', { token: 'tok' })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /All/ }))
    expect(screen.getAllByRole('row')).toHaveLength(4)
    await user.type(screen.getByLabelText('Search employees'), 'asha')
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(1)
    expect(within(rows[0]).getByText('Working')).toBeInTheDocument()
  })
})

describe('Settings: company-wide rollout', () => {
  const settings: AppSettings = {
    company_name: 'Casterly Private Limited', company_website: null, legal_disclaimer: null, show_logo_in_signature: true,
    addin_replace_outlook_signature: true, addin_disable_outlook_signature: false, addin_deployed_for_everyone: false,
    company_logo_url: '/static/brand/casterly-logo.png', public_base_url: 'https://x.example', updated_at: '2026-12-04T00:00:00Z',
  }

  it('warns before switching off own signatures while the add-in is not installed for everyone, and saves both', async () => {
    mocked.settingsApi.get.mockResolvedValue(settings)
    mocked.settingsApi.update.mockResolvedValue({ ...settings, addin_disable_outlook_signature: true, addin_deployed_for_everyone: true })
    renderApp('/admin/settings', { token: 'tok' })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('switch', { name: /switch off employees' own Outlook signatures/i }))
    expect(screen.getByText(/Turn this on only after the add-in is installed for everyone/)).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: /installed for everyone/i }))
    expect(screen.queryByText(/Turn this on only after the add-in is installed for everyone/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(mocked.settingsApi.update).toHaveBeenCalledWith(
      expect.objectContaining({ addin_disable_outlook_signature: true, addin_deployed_for_everyone: true }),
    )
  })
})
