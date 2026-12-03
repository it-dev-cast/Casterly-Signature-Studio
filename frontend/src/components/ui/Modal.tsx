import type { ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { DialogOverlay } from '@/design-system/components/ui/dialog'
import { cn } from '@/lib/utils'

/**
 * Create/edit panel in the shared Nexus right-hand drawer (same as Core's and Renew's FormDrawer),
 * with a sticky footer for the actions. Radix handles focus, Escape and stacked dialogs.
 */
const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }

interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: keyof typeof widths
  /** Prevent closing (e.g. while a request is running). */
  locked?: boolean
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', locked }: ModalProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && !locked && onClose()}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => {
            // Focus the first form control, like the rest of the Nexus forms.
            const first = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('input, select, textarea')
            if (first) {
              e.preventDefault()
              first.focus()
            }
          }}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-[var(--color-border)] bg-[var(--color-card)] shadow-float outline-none',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=closed]:duration-200 data-[state=open]:duration-200',
            widths[size],
          )}
        >
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--color-border)] px-6 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-base font-semibold text-[var(--color-card-foreground)]">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-[var(--color-muted-foreground)]">{description}</DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">{typeof title === 'string' ? title : 'Dialog'}</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close"
              disabled={locked}
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-50 dark:hover:bg-gray-800 dark:hover:text-gray-300"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-card)] px-6 py-4">
              {footer}
            </footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
