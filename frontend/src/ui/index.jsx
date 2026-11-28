import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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

// Centered dialog, portaled to <body> so animated ancestors can't become its containing block.
// `className` replaces the default width/alignment, e.g. className="max-w-2xl text-left" for a form dialog.
export function Modal({ open, onClose, children, className = 'max-w-sm text-center' }) {
  useEffect(() => {
    if (!open || !onClose) return
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/50 px-4 backdrop-blur-sm animate-fade-in"
      onClick={() => onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`max-h-[calc(100vh-2rem)] w-full space-y-5 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl animate-scale-in ${className}`}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

const alertIcons = { error: AlertCircle, success: CheckCircle2, warning: TriangleAlert, info: Info }

// ---- Toasts: short feedback that slides in at the top and disappears on its own ----
// Usage: toast('Room updated.', { tone: 'success' })   // tone: info | success | warning | error
const TOAST_DURATION = 5000
let pushToast = null
const toastQueue = []
let toastSeq = 0

export function toast(message, { tone = 'info', duration = TOAST_DURATION } = {}) {
  if (!message) return
  const entry = { id: ++toastSeq, message, tone, duration }
  if (pushToast) pushToast(entry)
  else toastQueue.push(entry)
}

function ToastItem({ item, onClose }) {
  const [paused, setPaused] = useState(false)
  const remaining = useRef(item.duration)
  const startedAt = useRef(0)

  useEffect(() => {
    if (paused) return
    startedAt.current = Date.now()
    const timer = setTimeout(onClose, remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current -= Date.now() - startedAt.current
    }
  }, [paused, onClose])

  const Icon = alertIcons[item.tone] || Info
  return (
    <div
      role={item.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`alert alert-${item.tone} toast pointer-events-auto relative w-full overflow-hidden shadow-lg shadow-slate-900/10`}
    >
      <Icon />
      <div className="flex-1">{item.message}</div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className="-m-1 rounded-md p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
      >
        <X size={16} />
      </button>
      <span
        className="toast-progress"
        style={{ animationDuration: `${item.duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
        aria-hidden="true"
      />
    </div>
  )
}

// Mount once near the root of the app.
export function ToastHost() {
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    pushToast = entry => setToasts(ts => [...ts.filter(t => t.message !== entry.message), entry].slice(-4))
    if (toastQueue.length) toastQueue.splice(0).forEach(pushToast)
    return () => { pushToast = null }
  }, [])

  const closers = useRef({})
  const closerFor = id => (closers.current[id] ||= () => {
    delete closers.current[id]
    setToasts(ts => ts.filter(t => t.id !== id))
  })

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-4">
      {toasts.map(t => <ToastItem key={t.id} item={t} onClose={closerFor(t.id)} />)}
    </div>,
    document.body
  )
}

// ---- In-app popup messages (replacement for window.alert / window.confirm) ----
// Usage: showAlert('Saved!', { tone: 'success' })
//        if (!(await showConfirm('Delete this?', { tone: 'error', confirmText: 'Delete' }))) return
const popupStyles = {
  info: { ring: 'bg-brand-50 text-brand-600 ring-brand-50/50', title: 'Notice', btn: 'btn-primary' },
  success: { ring: 'bg-emerald-50 text-emerald-600 ring-emerald-50/50', title: 'Success', btn: 'btn-success' },
  warning: { ring: 'bg-amber-50 text-amber-600 ring-amber-50/50', title: 'Heads up', btn: 'btn-primary' },
  error: { ring: 'bg-rose-50 text-rose-600 ring-rose-50/50', title: 'Something went wrong', btn: 'btn-danger' },
}

let pushPopup = null
const popupQueue = []

function openPopup(popup) {
  return new Promise(resolve => {
    const entry = { ...popup, resolve }
    if (pushPopup) pushPopup(entry)
    else popupQueue.push(entry)
  })
}

export function showAlert(message, { tone = 'info', title } = {}) {
  return openPopup({ kind: 'alert', message, tone, title })
}

export function showConfirm(message, { tone = 'warning', title = 'Are you sure?', confirmText = 'Confirm', cancelText = 'Cancel' } = {}) {
  return openPopup({ kind: 'confirm', message, tone, title, confirmText, cancelText })
}

// Mount once near the root of the app.
export function PopupHost() {
  const [queue, setQueue] = useState([])

  useEffect(() => {
    pushPopup = entry => setQueue(q => [...q, entry])
    if (popupQueue.length) setQueue(q => [...q, ...popupQueue.splice(0)])
    return () => { pushPopup = null }
  }, [])

  const current = queue[0]
  if (!current) return null

  const close = result => {
    current.resolve(result)
    setQueue(q => q.slice(1))
  }
  const style = popupStyles[current.tone] || popupStyles.info
  const Icon = alertIcons[current.tone] || Info
  const isConfirm = current.kind === 'confirm'

  return (
    <Modal open onClose={() => close(false)}>
      <div className={`mx-auto grid h-14 w-14 place-items-center rounded-full ring-8 ${style.ring}`}>
        <Icon size={28} />
      </div>
      <div>
        <h4 className="text-lg font-bold">{current.title || style.title}</h4>
        <p className="mt-2 text-sm text-slate-600 whitespace-pre-line">{current.message}</p>
      </div>
      {isConfirm ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => close(false)}>{current.cancelText}</button>
          <button type="button" className={`btn ${style.btn}`} onClick={() => close(true)} autoFocus>{current.confirmText}</button>
        </div>
      ) : (
        <button type="button" className={`btn ${style.btn} btn-block`} onClick={() => close(true)} autoFocus>OK</button>
      )}
    </Modal>
  )
}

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
