import { AlertTriangle, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import { Alert as DsAlert } from '@/design-system/components/ui/alert'
import { cn } from '@/lib/utils'
import { Button } from './Button'
import { Spinner } from './Spinner'

/** Loading / empty / error states in the shared Nexus design-system style. */
export function LoadingState({ label = 'Loading...', className = 'py-16' }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 text-sm text-slate-500 dark:text-gray-400', className)} role="status">
      <Spinner className="h-6 w-6 text-primary-600" />
      <span>{label}</span>
    </div>
  )
}

interface EmptyStateProps {
  title: string
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
}

export function EmptyState({ title, description, action, icon, className = 'py-14' }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 text-center', className)}>
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-gray-800 dark:text-gray-500">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <p className="mt-4 text-sm font-medium text-slate-600 dark:text-gray-300">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-400 dark:text-gray-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry, className = 'py-14' }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 text-center', className)} role="alert">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ruby-50 text-ruby-500 dark:bg-ruby-500/15">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <p className="mt-4 text-sm font-medium text-slate-700 dark:text-gray-200">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'warning'; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'}>
      <DsAlert variant={tone}>{children}</DsAlert>
    </div>
  )
}
