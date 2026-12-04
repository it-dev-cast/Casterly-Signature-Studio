import { AlertTriangle, CheckCircle2, Clock, MailCheck, Search, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Badge, type Tone } from '../../components/ui/Badge'
import { Card, StatCard } from '../../components/ui/Card'
import { Avatar, PageHeader, Segmented, table } from '../../components/ui/Misc'
import { Alert, EmptyState, ErrorState, LoadingState } from '../../components/ui/States'
import { useCoverage } from '../../hooks/queries'
import type { CoverageItem, CoverageStatus } from '../../types/api'
import { friendlyError } from '../../utils/errors'
import { formatDateTime } from '../../utils/format'

/**
 * Outlook Coverage: which employees get the automatic Casterly signature, from what the Outlook
 * add-in itself reported. Nothing is guessed; an employee the add-in never reported is "Not set up".
 */
const STATUS: Record<CoverageStatus, { label: string; tone: Tone }> = {
  working: { label: 'Working', tone: 'green' },
  not_recent: { label: 'Not used recently', tone: 'amber' },
  kept_own: { label: 'Own signature kept', tone: 'violet' },
  error: { label: 'Problem', tone: 'red' },
  not_set_up: { label: 'Not set up', tone: 'gray' },
}

type Filter = 'attention' | 'working' | 'all'

const needsAttention = (item: CoverageItem) => item.status !== 'working'

function lastActivity(item: CoverageItem) {
  if (item.last_inserted_at) return formatDateTime(item.last_inserted_at)
  if (item.last_seen_at) return `Seen ${formatDateTime(item.last_seen_at)}`
  return '—'
}

function note(item: CoverageItem, staleDays: number) {
  switch (item.status) {
    case 'error':
      return item.last_detail ?? 'The add-in reported an error.'
    case 'not_recent':
      return `No signature added in the last ${staleDays} days.`
    case 'kept_own':
      return 'Their own Outlook signature is used ("keep" setting).'
    case 'not_set_up':
      return item.classic_installed_at
        ? `Classic Outlook installer only (${formatDateTime(item.classic_installed_at)}); details don't update by themselves.`
        : 'No automatic signature yet.'
    default:
      return ''
  }
}

export function CoveragePage() {
  const coverage = useCoverage()
  const [filter, setFilter] = useState<Filter>('attention')
  const [search, setSearch] = useState('')

  const items = useMemo(() => {
    const all = coverage.data?.items ?? []
    const q = search.trim().toLowerCase()
    return all.filter((item) => {
      if (filter === 'attention' && !needsAttention(item)) return false
      if (filter === 'working' && needsAttention(item)) return false
      return !q || item.full_name.toLowerCase().includes(q) || item.email.toLowerCase().includes(q)
    })
  }, [coverage.data, filter, search])

  const header = (
    <PageHeader
      icon={MailCheck}
      hue="teal"
      title="Outlook Coverage"
      description="Who gets the automatic Casterly signature in Outlook, as reported by the add-in."
    />
  )

  if (coverage.isLoading) return <>{header}<LoadingState label="Loading coverage..." /></>
  if (coverage.isError || !coverage.data) {
    return (
      <>
        {header}
        <ErrorState message={friendlyError(coverage.error, 'Unable to load coverage.')} onRetry={() => coverage.refetch()} />
      </>
    )
  }

  const { counts, total, stale_after_days: staleDays, deployed_for_everyone: deployed } = coverage.data
  const attention = total - counts.working

  return (
    <>
      {header}
      {!deployed && (
        <div className="mb-6">
          <Alert tone="info">
            The add-in is not yet marked as installed for everyone. Once a Microsoft 365 admin installs it for all users
            (Integrated apps), turn on <strong>Installed for everyone</strong> in <Link to="/admin/settings" className="font-medium underline">Settings</Link>.
          </Alert>
        </div>
      )}

      <div className="kpi-stagger mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Working" value={`${counts.working} / ${total}`} hint={`Signature added in the last ${staleDays} days`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <StatCard label="Not used recently" value={counts.not_recent} hint={`Nothing added for ${staleDays}+ days`} icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard label="Not set up" value={counts.not_set_up} hint="Add-in never reported" icon={<UserX className="h-5 w-5" />} tone="violet" />
        <StatCard label="Problems" value={counts.error + counts.kept_own} hint="Errors or own signature kept" icon={<AlertTriangle className="h-5 w-5" />} tone="lime" />
      </div>

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <Segmented
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'attention', label: 'Needs attention', count: attention },
              { value: 'working', label: 'Working', count: counts.working },
              { value: 'all', label: 'All', count: total },
            ]}
          />
          <div className="relative md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email"
              aria-label="Search employees"
              className="h-9 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] pl-9 pr-3 text-sm shadow-sm focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6" />}
            title={filter === 'attention' && !search ? 'Everyone is covered' : 'No employees match'}
            description={filter === 'attention' && !search ? 'Every active employee gets the automatic signature.' : undefined}
          />
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Employee</th>
                  <th className={table.th}>Status</th>
                  <th className={table.th}>Outlook</th>
                  <th className={table.th}>Last signature added</th>
                  <th className={table.th}>Note</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.employee_id} className={table.row}>
                    <td className={table.td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={item.full_name} size={32} />
                        <div className="min-w-0">
                          <Link to={`/admin/employees/${item.employee_id}`} className="block truncate font-medium text-slate-900 hover:text-primary-700 dark:text-gray-100">
                            {item.full_name}
                          </Link>
                          <p className="truncate text-xs text-slate-500 dark:text-gray-400">{item.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className={table.td}>
                      <Badge tone={STATUS[item.status].tone} dot>
                        {STATUS[item.status].label}
                      </Badge>
                    </td>
                    <td className={table.td}>{item.outlook ?? '—'}</td>
                    <td className={`${table.td} whitespace-nowrap`}>{lastActivity(item)}</td>
                    <td className={`${table.td} max-w-xs text-xs text-slate-500 dark:text-gray-400`}>{note(item, staleDays)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
