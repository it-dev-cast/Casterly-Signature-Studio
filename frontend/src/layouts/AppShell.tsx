import {
  ChevronLeft,
  ChevronRight,
  Image,
  LayoutDashboard,
  LayoutTemplate,
  MailCheck,
  LogOut,
  Menu,
  PenLine,
  ScrollText,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { PRODUCT_LOGO, PRODUCT_MARK } from '../components/common/CompanyBrand'
import { CasterlyProduct } from '../components/common/CasterlyProduct'
import { Avatar } from '../components/ui/Misc'
import { Spinner } from '../components/ui/Spinner'
import { hueFor, type HueName } from '@/design-system/components/shell/hues'
import { Sheet, SheetContent, SheetTitle } from '@/design-system/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useBranding } from '../hooks/queries'
import { useAuth } from '../hooks/useAuth'

/**
 * Signature Studio shell on the shared Nexus design system: the same sidebar (icon tiles, section
 * headings, collapsible rail, profile card), top bar and page area as Nexus Core and Renew.
 */
interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  hue?: HueName
}

interface NavSection {
  title: string
  items: NavItem[]
}

const ADMIN_NAV: NavSection[] = [
  { title: 'Overview', items: [{ to: '/admin/overview', label: 'Overview', icon: LayoutDashboard, hue: 'sky' }] },
  {
    title: 'Manage',
    items: [
      { to: '/admin/employees', label: 'Employees', icon: Users, hue: 'violet' },
      { to: '/admin/signatures', label: 'Signatures', icon: PenLine, hue: 'emerald' },
      { to: '/admin/banners', label: 'Banners', icon: Image, hue: 'orange' },
      { to: '/admin/templates', label: 'Templates', icon: LayoutTemplate, hue: 'cyan' },
      { to: '/admin/coverage', label: 'Outlook Coverage', icon: MailCheck, hue: 'teal' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, hue: 'slate' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, hue: 'slate' },
    ],
  },
]

const EMPLOYEE_NAV: NavSection[] = [
  {
    title: 'My workspace',
    items: [
      { to: '/employee/signature', label: 'My Signature', icon: PenLine, hue: 'emerald' },
      { to: '/employee/profile', label: 'My Profile', icon: UserRound, hue: 'violet' },
    ],
  },
]

const PAGE_TITLES: Record<string, string> = {
  overview: 'Overview',
  employees: 'Employees',
  signatures: 'Signatures',
  banners: 'Banners',
  templates: 'Templates',
  coverage: 'Outlook Coverage',
  audit: 'Audit Logs',
  settings: 'Settings',
  signature: 'My Signature',
  profile: 'My Profile',
}

const COLLAPSE_KEY = 'sigstudio.sidebar.collapsed'
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-1'
const ITEM_BASE = 'group/item relative flex items-center gap-2.5 rounded-lg transition-colors'
const IDLE =
  'text-sm font-medium text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 dark:text-gray-200 dark:hover:bg-white/[0.06] dark:hover:text-white'
const ACTIVE = 'bg-primary-100/80 text-sm font-semibold text-primary-700 dark:bg-white/[0.08] dark:text-primary-300'
const HEADING = 'px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-gray-500'
const ICON_BUTTON =
  'flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200'

function readCollapsed(): boolean {
  try {
    const stored = window.localStorage.getItem(COLLAPSE_KEY)
    if (stored !== null) return stored === '1'
  } catch {
    // Storage unavailable: fall back to the window width.
  }
  return window.innerWidth < 1366
}

function BrandHeader({ collapsed }: { collapsed: boolean }) {
  const { data } = useBranding()
  if (collapsed) {
    return (
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-gray-800 dark:bg-gray-900">
        <img src={PRODUCT_MARK} alt="Signature Studio" className="h-9 w-9 rounded-[22%] object-contain" draggable={false} />
      </div>
    )
  }
  return (
    <div className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-gray-800 dark:bg-gray-900">
      <img src={PRODUCT_LOGO} alt="Signature Studio logo" className="h-11 w-11 shrink-0 rounded-[22%] object-contain" draggable={false} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-gray-100">Signature Studio</p>
        {data?.company_name && (
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary-700 dark:text-secondary-300" title={data.company_name}>
            {data.company_name}
          </p>
        )}
      </div>
    </div>
  )
}

function NavList({ sections, collapsed, onNavigate }: { sections: NavSection[]; collapsed: boolean; onNavigate?: () => void }) {
  if (collapsed) {
    return (
      <nav className="flex flex-col items-center gap-1 px-2" aria-label="Main">
        {sections.map((section, index) => (
          <div key={section.title} className="flex w-full flex-col items-center gap-1">
            {index > 0 && <div className="my-1 w-8 border-t border-slate-200 dark:border-gray-800" />}
            {section.items.map((item) => (
              <Tooltip key={item.to} delayDuration={200}>
                <TooltipTrigger asChild>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    aria-label={item.label}
                    className={({ isActive }) => cn(ITEM_BASE, 'h-10 w-10 justify-center', FOCUS_RING, isActive ? hueFor({ ...item, section: section.title }).active : IDLE)}
                  >
                    {({ isActive }) => <item.icon className={cn('h-[18px] w-[18px]', !isActive && hueFor({ ...item, section: section.title }).rail)} />}
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        ))}
      </nav>
    )
  }
  return (
    <nav className="flex flex-col gap-3 px-3" aria-label="Main">
      {sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-0.5">
          <p className={HEADING}>{section.title}</p>
          {section.items.map((item) => {
            const hue = hueFor({ ...item, section: section.title })
            return (
              <NavLink key={item.to} to={item.to} onClick={onNavigate} className={({ isActive }) => cn(ITEM_BASE, 'h-9 px-2', FOCUS_RING, isActive ? ACTIVE : IDLE)}>
                {({ isActive }) => (
                  <>
                    <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors', isActive ? hue.active : hue.idle)}>
                      <item.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function ProfileCard({ collapsed }: { collapsed: boolean }) {
  const { user, employee, logout } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const displayName = employee?.full_name ?? (user?.role === 'ADMIN' ? 'Administrator' : user?.email ?? '')
  const signOut = async () => {
    setSigningOut(true)
    await logout()
  }
  const logoutIcon = signingOut ? <Spinner className="h-4 w-4" /> : <LogOut className="h-4 w-4" />

  return (
    <div className={cn('border-t border-slate-200 bg-slate-100/70 dark:border-gray-800 dark:bg-white/[0.03]', collapsed ? 'px-2 py-3' : 'p-3')}>
      <div className="mb-3"><CasterlyProduct collapsed={collapsed} /></div>
      {!collapsed && <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-gray-500">Account</p>}
      <div className={cn('rounded-xl border border-slate-200/80 bg-white dark:border-gray-800 dark:bg-gray-900', collapsed ? 'mx-auto flex w-12 flex-col items-center gap-1 py-2' : 'flex items-center gap-3 p-2')}>
        <Avatar name={displayName || 'User'} src={employee?.profile_photo_url} size={32} />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-gray-100">{displayName}</p>
            <p className="truncate text-xs text-slate-500 dark:text-gray-400">{user?.email}</p>
          </div>
        )}
        <button type="button" onClick={signOut} disabled={signingOut} aria-label="Logout" title="Logout" className={cn(ICON_BUTTON, 'h-8 w-8 shrink-0 disabled:opacity-60')}>
          {logoutIcon}
        </button>
      </div>
    </div>
  )
}

export function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const sections = user?.role === 'ADMIN' ? ADMIN_NAV : EMPLOYEE_NAV
  const page = PAGE_TITLES[location.pathname.split('/')[2] ?? '']

  // Close the mobile drawer on navigation.
  useEffect(() => setMobileOpen(false), [location.pathname])

  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, prev ? '0' : '1')
      } catch {
        // Not remembered; the toggle still works for this visit.
      }
      return !prev
    })

  return (
    <TooltipProvider delayDuration={150}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-700 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="app-atmosphere flex h-screen overflow-hidden">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'relative hidden shrink-0 flex-col border-r border-slate-200 bg-[var(--color-sidebar)] text-[var(--color-sidebar-foreground)] transition-[width] duration-200 ease-in-out dark:border-gray-800 lg:flex',
            collapsed ? 'w-20' : 'w-72',
          )}
        >
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'absolute -right-3.5 top-8 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-primary-50 hover:text-primary-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400',
              FOCUS_RING,
            )}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
          <div className={cn('flex flex-col items-center p-3.5', collapsed && 'px-2')}>
            <BrandHeader collapsed={collapsed} />
          </div>
          <div className="nav-scroll flex-1 overflow-y-auto pb-3">
            <NavList sections={sections} collapsed={collapsed} />
          </div>
          <ProfileCard collapsed={collapsed} />
        </aside>

        <div className="relative z-[1] flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 min-w-0 shrink-0 items-center gap-2 border-b border-slate-200/80 bg-slate-50/90 px-4 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-950/80 lg:px-7">
            <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className={cn(ICON_BUTTON, 'lg:hidden')}>
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                <li className="truncate text-slate-400 dark:text-gray-500">Signature Studio</li>
                {page && (
                  <>
                    <li aria-hidden="true" className="text-slate-300 dark:text-gray-600">
                      /
                    </li>
                    <li aria-current="page" className="truncate font-medium text-slate-700 dark:text-gray-200">
                      {page}
                    </li>
                  </>
                )}
              </ol>
            </nav>
          </header>
          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 focus:outline-none lg:p-7">
            <div className="enter-fade-up mx-auto w-full min-w-0 max-w-7xl" key={location.pathname}>
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {/* Tablet / mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="flex w-[300px] max-w-[88vw] flex-col bg-[var(--color-sidebar)] p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="flex flex-col items-center p-3.5">
            <BrandHeader collapsed={false} />
          </div>
          <div className="nav-scroll flex-1 overflow-y-auto pb-3">
            <NavList sections={sections} collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
          <ProfileCard collapsed={false} />
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  )
}
