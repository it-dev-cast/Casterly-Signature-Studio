import type { ReactNode } from 'react'
import { Card as DsCard } from '@/design-system/components/ui/card'
import { cn } from '@/lib/utils'

/** Panels on the shared Nexus design-system card (same look as Core and Renew). */
interface CardProps {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
}

export function Card({ title, description, actions, children, className = '', bodyClassName = 'p-5' }: CardProps) {
  return (
    <DsCard className={cn('overflow-hidden', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-title text-[var(--color-card-foreground)]">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </DsCard>
  )
}

/** KPI tile colours: the shared design-system hues. */
const statTones = {
  brand: 'bg-primary-100 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300',
  lime: 'bg-lime-100 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300',
  green: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  violet: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
}

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: keyof typeof statTones
}

export function StatCard({ label, value, hint, icon, tone = 'brand' }: StatCardProps) {
  return (
    <DsCard interactive className="p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-eyebrow pt-1.5 text-[var(--color-muted-foreground)]">{label}</p>
        {icon && <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', statTones[tone])}>{icon}</span>}
      </div>
      <p className="text-numeric mt-1 truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-gray-100">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-[var(--color-muted-foreground)]">{hint}</p>}
    </DsCard>
  )
}
