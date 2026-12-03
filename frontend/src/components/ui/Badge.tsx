import type { ReactNode } from 'react'
import { Badge as DsBadge } from '@/design-system/components/ui/badge'
import type { BannerStatus } from '../../types/api'

export type Tone = 'gray' | 'green' | 'blue' | 'amber' | 'red' | 'violet'

/** Tone -> shared design-system badge variant (same pills as Core and Renew). */
const VARIANT = {
  gray: 'slate',
  green: 'success',
  blue: 'default',
  amber: 'warning',
  red: 'destructive',
  violet: 'info',
} as const

export function Badge({ tone = 'gray', children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <DsBadge variant={VARIANT[tone]}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </DsBadge>
  )
}

const bannerTones: Record<BannerStatus, Tone> = {
  DRAFT: 'gray',
  SCHEDULED: 'violet',
  PUBLISHED: 'green',
  EXPIRED: 'amber',
  ARCHIVED: 'red',
}

const bannerLabels: Record<BannerStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  PUBLISHED: 'Published',
  EXPIRED: 'Expired',
  ARCHIVED: 'Archived',
}

export function BannerStatusBadge({ status }: { status: BannerStatus }) {
  return (
    <Badge tone={bannerTones[status]} dot>
      {bannerLabels[status]}
    </Badge>
  )
}

export function ActiveBadge({ active, activeLabel = 'Active', inactiveLabel = 'Inactive' }: { active: boolean; activeLabel?: string; inactiveLabel?: string }) {
  return (
    <Badge tone={active ? 'green' : 'gray'} dot>
      {active ? activeLabel : inactiveLabel}
    </Badge>
  )
}
