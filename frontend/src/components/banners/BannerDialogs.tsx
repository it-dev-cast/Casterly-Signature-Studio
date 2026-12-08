import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Alert } from '../ui/States'
import { formatDateTime } from '../../utils/format'

interface BaseProps {
  open: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Start / end of a banner with dates (a campaign such as a festival); null for an everyday banner. */
export type BannerSchedule = { start: string | null; end: string | null } | null

export function PublishConfirmDialog({
  bannerName,
  replacing,
  schedule,
  everyday,
  ...props
}: BaseProps & { bannerName?: string; replacing?: string | null; schedule?: BannerSchedule; everyday?: string | null }) {
  return (
    <ConfirmDialog
      {...props}
      title="Publish this banner?"
      message={
        schedule
          ? 'This banner has dates: it appears in employee email signatures only between them.'
          : 'Publishing this banner will make it appear in employee email signatures.'
      }
      confirmLabel="Publish Banner"
    >
      {bannerName && (
        <p>
          Banner: <span className="font-medium text-slate-900">{bannerName}</span>
        </p>
      )}
      {schedule && (
        <Alert tone="info">
          Shown {schedule.start ? `from ${formatDateTime(schedule.start)}` : 'from now'}
          {schedule.end ? ` until ${formatDateTime(schedule.end)}` : ' with no end date'}.{' '}
          {everyday
            ? `“${everyday}” stays published and comes back in signatures ${schedule.end ? 'when this one ends' : 'if this one is unpublished'}.`
            : schedule.end
              ? 'Signatures have no banner outside these dates unless an everyday banner (one without dates) is published.'
              : ''}
        </Alert>
      )}
      {replacing && (
        <Alert tone="warning">
          “{replacing}” is the current everyday banner and will be unpublished automatically.
        </Alert>
      )}
      <p className="text-xs text-slate-500">Emails that have already been sent are not changed.</p>
    </ConfirmDialog>
  )
}

export function UnpublishConfirmDialog({ bannerName, ...props }: BaseProps & { bannerName?: string }) {
  return (
    <ConfirmDialog
      {...props}
      tone="danger"
      title="Unpublish this banner?"
      message={
        <>
          {bannerName ? <span className="font-medium text-slate-900">“{bannerName}”</span> : 'This banner'} will be removed from all
          employee signatures. Signatures will have no banner until another one is published.
        </>
      }
      confirmLabel="Unpublish"
    />
  )
}

export function ArchiveConfirmDialog({ bannerName, ...props }: BaseProps & { bannerName?: string }) {
  return (
    <ConfirmDialog
      {...props}
      tone="danger"
      title="Archive this banner?"
      message={<>“{bannerName}” will be archived. Archived banners cannot be edited or published and never appear in signatures.</>}
      confirmLabel="Archive"
    />
  )
}

export function DeleteBannerDialog({ bannerName, ...props }: BaseProps & { bannerName?: string }) {
  return (
    <ConfirmDialog
      {...props}
      tone="danger"
      title="Delete this banner?"
      message={<>“{bannerName}” will be permanently deleted. This cannot be undone.</>}
      confirmLabel="Delete"
    />
  )
}
