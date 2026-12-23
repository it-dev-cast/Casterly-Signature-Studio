import { cn } from '@/lib/utils'

/** Brand line shown in the sidebar and on the sign-in page, the same as Nexus Core and Renew. */
export const CASTERLY_PRODUCT = 'A Casterly product'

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

/** Sidebar line, above the profile card: C mark + "A Casterly product" (copyright on hover). */
export function CasterlyProduct({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <p title={copyrightNotice()}
      className={cn('flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-gray-400', collapsed ? 'justify-center' : 'px-1')}>
      <CasterlyMark />
      {!collapsed && CASTERLY_PRODUCT}
    </p>
  )
}

/** One line at the foot of the sign-in page. */
export function AppFooter({ className }: { className?: string }) {
  return (
    <footer className={cn('flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 py-4 text-center text-[11px] text-slate-400', className)}>
      <span className="inline-flex items-center gap-2">
        <span className="inline-flex items-center rounded-[5px] bg-white px-[3px] py-[2px]">
          <CasterlyMark className="h-3.5" />
        </span>
        {CASTERLY_PRODUCT}
      </span>
      <span aria-hidden="true" className="h-3 w-px bg-current opacity-40" />
      <span className="opacity-80">{copyrightNotice()}</span>
    </footer>
  )
}
