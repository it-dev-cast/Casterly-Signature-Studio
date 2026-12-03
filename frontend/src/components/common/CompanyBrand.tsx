import { useBranding } from '../../hooks/queries'

// Signature Studio's own logo (design 3B), the same way Renew shows the Renew logo.
// The company logo (Settings) is still used inside employees' email signatures.
const BASE = import.meta.env.BASE_URL
export const PRODUCT_LOGO = `${BASE}signature-studio-logo.png` // full design, 64 px and up
export const PRODUCT_MARK = `${BASE}signature-studio-mark.png` // simplified design, small sizes

function ProductMark({ size }: { size: number }) {
  return (
    <img
      src={size >= 56 ? PRODUCT_LOGO : PRODUCT_MARK}
      alt="Signature Studio logo"
      width={size}
      height={size}
      className="shrink-0 rounded-[22%] shadow-sm"
      draggable={false}
    />
  )
}

/**
 * Signature Studio logo and name, with the company name underneath.
 *  - sidebar: the app sidebar
 *  - topbar:  compact, for the mobile top bar
 *  - login:   large, centred
 */
export function CompanyBrand({ variant = 'sidebar' }: { variant?: 'sidebar' | 'topbar' | 'login' }) {
  const { data } = useBranding()
  const name = data?.company_name

  if (variant === 'login') {
    return (
      <div className="flex flex-col items-center text-center">
        <ProductMark size={72} />
        {name && <p className="mt-4 text-sm font-medium text-slate-600">{name}</p>}
      </div>
    )
  }

  const large = variant === 'sidebar'
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductMark size={large ? 38 : 34} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold text-slate-900">Signature Studio</p>
        {name && (
          <p className="truncate text-xs text-slate-500" title={name}>
            {name}
          </p>
        )}
      </div>
    </div>
  )
}
