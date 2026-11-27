import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Crown, Info, TriangleAlert, X } from 'lucide-react'

export const Logo = ({ light = false }) => (
  <span className="flex items-center gap-2.5">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-900 text-gold-300 shadow-md shadow-brand-900/30 ring-1 ring-white/10">
      <Crown size={18} strokeWidth={2.4} />
    </span>
    <span className={`font-display text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-brand-950'}`}>
      Royal<span className={light ? 'text-gold-300' : 'text-gold-500'}>Stays</span>
    </span>
  </span>
)

export function Spinner({ className = '' }) {
  return <span className={`spinner ${className}`} aria-hidden="true" />
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-slate-500 animate-fade-in">
      <Spinner className="text-2xl text-brand-500" />
      {label}
    </div>
  )
}

// Segmented control with an indicator that slides to the active tab.
// tabs: [{ value, label, icon?: LucideIcon, disabled?, title? }]
export function Tabs({ tabs, value, onChange, className = '', stretch = false }) {
  const listRef = useRef(null)
  const [indicator, setIndicator] = useState(null)

  const measure = useCallback(() => {
    const el = listRef.current?.querySelector('[aria-selected="true"]')
    if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth })
  }, [])

  useLayoutEffect(measure, [measure, value, tabs.length])

  useEffect(() => {
    if (!listRef.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(listRef.current)
    return () => observer.disconnect()
  }, [measure])

  return (
    <div
      ref={listRef}
      role="tablist"
      className={`tabs ${stretch ? 'flex w-full' : ''} ${className}`}
    >
      {indicator && <span className="tabs-indicator" style={indicator} aria-hidden="true" />}
      {tabs.map(({ value: v, label, icon: Icon, disabled, title }) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          disabled={disabled}
          title={title}
          onClick={() => onChange(v)}
          className={`tab ${stretch ? 'flex-1' : ''}`}
        >
          {Icon && <Icon size={17} strokeWidth={2.2} />}
          <span className={Icon && stretch ? 'hidden sm:inline' : ''}>{label}</span>
        </button>
      ))}
    </div>
  )
}

// Page frame shared by the owner and worker consoles
export function DashboardShell({ eyebrow, title, description, tabs, tab, onTabChange, children }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-500">{eyebrow}</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-brand-950">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      <Tabs tabs={tabs} value={tab} onChange={onTabChange} stretch />
      <div key={tab} className="animate-fade-up">{children}</div>
    </div>
  )
}

export function SectionHeader({ title, description, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h3 className="text-xl font-bold">{title}</h3>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions}
    </div>
  )
}

const alertIcons = { error: AlertCircle, success: CheckCircle2, warning: TriangleAlert, info: Info }

export function Alert({ tone = 'info', children, onDismiss, className = '' }) {
  const Icon = alertIcons[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`alert alert-${tone} ${className}`}>
      <Icon />
      <div className="flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-m-1 rounded-md p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center animate-fade-up">
      {Icon && (
        <div className="icon-tile h-14 w-14 rounded-2xl animate-float">
          <Icon size={26} />
        </div>
      )}
      <div className="font-semibold text-slate-900">{title}</div>
      {text && <div className="max-w-sm text-sm text-slate-500">{text}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function CardSkeleton({ count = 3 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="card space-y-4 p-5">
      <div className="flex items-center gap-3">
        <div className="skeleton h-11 w-11 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-3 w-1/3" />
        </div>
      </div>
      <div className="skeleton h-3 w-full" />
      <div className="skeleton h-3 w-4/5" />
    </div>
  ))
}

const statusTones = {
  available: 'success',
  paid: 'success',
  accepted: 'info',
  booked: 'brand',
  occupied: 'brand',
  pending: 'warning',
  cleaning: 'neutral',
  cancelled: 'danger',
  sold_out: 'danger',
}

export function StatusBadge({ status, className = '' }) {
  const label = String(status ?? '').replace(/_/g, ' ')
  return (
    <span className={`badge badge-dot badge-${statusTones[status] || 'neutral'} ${className}`}>
      {label}
    </span>
  )
}

export function formatMoney(value) {
  const n = Number(value)
  return `Rs. ${Number.isFinite(n) ? n.toLocaleString('en-LK') : value}`
}
