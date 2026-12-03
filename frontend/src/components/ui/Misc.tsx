import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { HUES, type HueName } from '@/design-system/components/shell/hues'
import { cn } from '@/lib/utils'
import { assetUrl, initials } from '../../utils/format'

/** Page title row: the shared Nexus PageHeader (icon tile, title, one-line description, actions). */
export function PageHeader({
  title,
  description,
  actions,
  icon: Icon,
  hue = 'sky',
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  icon?: LucideIcon
  hue?: HueName
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', HUES[hue].active)}>
            <Icon className="h-[18px] w-[18px]" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold leading-7 text-slate-900 dark:text-gray-100">{title}</h1>
          {description && <p className="text-xs text-slate-500 dark:text-gray-400">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const url = assetUrl(src)
  const style = { width: size, height: size }
  if (url) return <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover ring-1 ring-[var(--color-border)]" />
  return (
    <span
      style={{ ...style, fontSize: size * 0.38 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300"
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

interface SegmentedProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; count?: number }[]
  label: string
}

export function Segmented<T extends string>({ value, onChange, options, label }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex min-h-9 flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 text-slate-500 dark:bg-gray-800 dark:text-gray-400">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex items-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
            value === o.value
              ? 'bg-white text-primary-700 shadow-soft dark:bg-gray-900 dark:text-primary-300'
              : 'hover:text-slate-900 dark:hover:text-white',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs text-slate-400">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex items-center justify-between gap-4 border-t border-[var(--color-border)] px-4 py-3 text-xs text-slate-500 dark:text-gray-400">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--color-input-border)] bg-white hover:bg-slate-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--color-input-border)] bg-white hover:bg-slate-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-[var(--color-border)]">
      {items.map((i) => (
        <div key={i.label} className="grid grid-cols-3 gap-4 py-2.5 text-sm">
          <dt className="text-slate-500 dark:text-gray-400">{i.label}</dt>
          <dd className="col-span-2 min-w-0 break-words text-slate-900 dark:text-gray-100">{i.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Data-table styles of the shared Nexus design system (Core's ui/table.tsx), so every table matches Core and Renew. */
export const table = {
  wrap: 'overflow-x-auto',
  table: 'min-w-full text-sm [&>thead]:border-b [&>thead]:border-black/[0.07] [&>thead]:bg-slate-50 dark:[&>thead]:border-white/10 dark:[&>thead]:bg-gray-800/60 [&>tbody]:divide-y [&>tbody]:divide-slate-100 dark:[&>tbody]:divide-gray-800',
  th: 'font-table-head h-10 whitespace-nowrap border-r border-black/[0.07] px-3 text-left align-middle text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500 last:border-r-0 dark:border-white/10 dark:text-gray-400',
  td: 'px-3 py-3 align-middle text-slate-700 dark:text-gray-300',
  row: 'transition-colors hover:bg-slate-50 dark:hover:bg-primary-500/[0.07]',
}
