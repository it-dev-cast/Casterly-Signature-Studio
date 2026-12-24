import { cn } from '@/lib/utils'

/** Brand line (text of the "Powered by Casterly" lockup), the same as Nexus Core and Renew. */
export const CASTERLY_PRODUCT = 'Powered by Casterly'

/** The copyright line; the year follows the calendar. */
export function copyrightNotice(): string {
  return `© ${new Date().getFullYear()} Casterly Private Limited. All rights reserved.`
}

/** The Casterly "C" mark. The company logo itself is used only inside email signatures. */
export function CasterlyMark({ className }: { className?: string }) {
  return (
    <img src={`${import.meta.env.BASE_URL}casterly-mark.png`} alt="" aria-hidden="true"
      className={cn('h-4 w-auto object-contain', className)} draggable={false} />
  )
}

/** The "POWERED BY [C] CASTERLY" lockup (transparent PNG with navy text). */
export function PoweredByCasterly({ className }: { className?: string }) {
  return (
    <img src={`${import.meta.env.BASE_URL}powered-by-casterly.png`} alt={CASTERLY_PRODUCT}
      className={cn('h-4 w-auto object-contain', className)} draggable={false} />
  )
}

/** Sidebar line, above the profile card: the "Powered by Casterly" lockup (copyright on hover);
 *  only the C mark when the sidebar is collapsed. In dark mode the lockup sits on a white pill. */
export function CasterlyProduct({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) {
    return (
      <p title={`${CASTERLY_PRODUCT} · ${copyrightNotice()}`} aria-label={CASTERLY_PRODUCT} className="flex justify-center">
        <CasterlyMark />
      </p>
    )
  }
  return (
    <p title={copyrightNotice()} className="flex px-1">
      <span className="inline-flex items-center rounded-md dark:bg-white dark:px-1.5 dark:py-1">
        <PoweredByCasterly />
      </span>
    </p>
  )
}

/** One line at the foot of the sign-in page. */
export function AppFooter({ className }: { className?: string }) {
  return (
    <footer className={cn('flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 py-4 text-center text-[11px] text-slate-400', className)}>
      <span className="inline-flex items-center rounded-md bg-white px-1.5 py-0.5">
        <PoweredByCasterly className="h-[18px]" />
      </span>
      <span aria-hidden="true" className="h-3 w-px bg-current opacity-40" />
      <span className="opacity-80">{copyrightNotice()}</span>
    </footer>
  )
}
