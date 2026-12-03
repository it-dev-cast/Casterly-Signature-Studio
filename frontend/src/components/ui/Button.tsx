import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Button as DsButton, buttonVariants } from '@/design-system/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Signature Studio buttons on the shared Nexus design system (same look as Core and Renew).
 * The props stay as before so screens did not need to change.
 */
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md'

const VARIANT = { primary: 'default', secondary: 'outline', danger: 'destructive', ghost: 'ghost' } as const
const SIZE = { sm: 'sm', md: 'default' } as const

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', extra = '') {
  return cn(buttonVariants({ variant: VARIANT[variant], size: SIZE[size] }), extra)
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, icon, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <DsButton type={type} variant={VARIANT[variant]} size={SIZE[size]} isLoading={loading} aria-busy={loading || undefined} {...rest}>
      {!loading && icon}
      {children}
    </DsButton>
  )
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant
  size?: Size
  icon?: ReactNode
}

export function ButtonLink({ variant = 'secondary', size = 'md', icon, className = '', children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, typeof className === 'string' ? className : '')} {...rest}>
      {icon}
      {children}
    </Link>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  tone?: 'default' | 'danger'
}

export function IconButton({ label, tone = 'default', className = '', children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-50 dark:text-gray-400',
        tone === 'danger' ? 'hover:bg-ruby-50 hover:text-ruby-600' : 'hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-gray-800 dark:hover:text-white',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
