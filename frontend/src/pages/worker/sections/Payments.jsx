import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { BedDouble, CalendarDays, Check, CircleDollarSign, Receipt, UtensilsCrossed } from 'lucide-react'
import { EmptyState, SectionHeader, Spinner, StatusBadge, Tabs, formatMoney, showAlert } from '../../../ui/index.jsx'

function aggregateItems(items) {
  const grouped = new Map()

  for (const item of Array.isArray(items) ? items : []) {
    const key = String(item.food_id ?? item.name ?? '')
    const qty = Number(item.qty)
    const price = Number(item.price)

    if (!grouped.has(key)) {
      grouped.set(key, {
        name: item.name,
        qty: 0,
        price: 0,
      })
    }

    const current = grouped.get(key)
    current.qty += Number.isFinite(qty) ? qty : 1
    current.price += Number.isFinite(price) ? price : 0
  }

  return Array.from(grouped.values())
}

export default function Payments() {
  const [tab, setTab] = useState('orders') // 'orders' | 'bookings'
  const [hotelId, setHotelId] = useState(null)
  const [orders, setOrders] = useState([])
  const [bookings, setBookings] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    (async () => {
      try {
        let hid = sessionStorage.getItem('hotel_id')
        if (!hid) {
          const uid = sessionStorage.getItem('user_id')
          if (uid) {
            const { data } = await axios.get(`http://localhost:4000/api/worker/my-hotel/${uid}`)
            if (data.hotel_id) {
              hid = String(data.hotel_id)
              sessionStorage.setItem('hotel_id', hid)
            }
          }
        }
        if (hid) {
          setHotelId(hid)
          await loadData(hid)
        }
      } finally {
        setLoaded(true)
      }
    })()
  }, [])

  const loadData = async (hid) => {
    try {
      const { data: o } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/orders`)
      setOrders(o)
    } catch {}
    try {
      const { data: b } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/bookings`)
      setBookings(b)
    } catch {}
  }

  const acceptOrder = async (order) => {
    await axios.put(`http://localhost:4000/api/worker/orders/${order.order_id}/accept`)
    await loadData(hotelId)
  }
  const markPaid = async (paymentId) => {
    await axios.put(`http://localhost:4000/api/worker/payments/${paymentId}/paid`)
    await loadData(hotelId)
  }

  // Paid can't be undone, so ask before running it: { title, amount, action }
  const [confirmPay, setConfirmPay] = useState(null)
  const [paying, setPaying] = useState(false)

  const runConfirmedPay = async () => {
    setPaying(true)
    try {
      await confirmPay.action()
      setConfirmPay(null)
    } catch (error) {
      showAlert(error.response?.data?.error || 'Failed to mark as paid.', { tone: 'error' })
    } finally {
      setPaying(false)
    }
  }

  const pendingCount = list => list.filter(x => x.status === 'pending').length

  return (
    <div className="space-y-6">

      {/* Header & Tabs */}
      <SectionHeader
        title="Payments"
        description="Accept incoming orders and bookings, then record payments."
        actions={
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'orders', label: `Orders${pendingCount(orders) ? ` (${pendingCount(orders)})` : ''}`, icon: UtensilsCrossed },
              { value: 'bookings', label: `Bookings${pendingCount(bookings) ? ` (${pendingCount(bookings)})` : ''}`, icon: BedDouble },
            ]}
          />
        }
      />

      {/* Orders Tab */}
      {tab === 'orders' && (
        <>
          {loaded && orders.length === 0 && <EmptyState icon={Receipt} title="No orders yet" />}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
            {orders.map(o => (
              <Card key={o.order_id}>
                <CardHeader icon={UtensilsCrossed} title={`Order #${o.order_id}`} subtitle={`Method: ${o.pickup_method}`} status={o.status} />
                <ul className="flex-1 space-y-1.5 border-t border-dashed border-slate-200 pt-3 text-sm">
                  {aggregateItems(o.items).map((it, idx) => (
                    <li key={idx} className="flex justify-between gap-3 text-slate-600">
                      <span>{it.name} <span className="text-slate-400">× {it.qty}</span></span>
                      <span className="tabular-nums">{formatMoney(it.price)}</span>
                    </li>
                  ))}
                </ul>
                <CardFooter amount={o.total_amount}>
                  {o.status === 'pending' && <ActionButton onClick={() => acceptOrder(o)}>Accept</ActionButton>}
                  {(o.status === 'accepted' || o.payment_id) &&
                    <PrimaryButton onClick={() => setConfirmPay({
                      title: `Order #${o.order_id}`,
                      amount: o.total_amount,
                      action: async () => {
                        if (o.payment_id) await markPaid(o.payment_id)
                        else {
                          await axios.put(`http://localhost:4000/api/worker/orders/${o.order_id}/paid`)
                          await loadData(hotelId)
                        }
                      },
                    })}>Paid</PrimaryButton>}
                </CardFooter>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Bookings Tab */}
      {tab === 'bookings' && (
        <>
          {loaded && bookings.length === 0 && <EmptyState icon={BedDouble} title="No bookings yet" />}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
            {bookings.map(b => (
              <Card key={b.booking_id}>
                <CardHeader icon={BedDouble} title={`Booking #${b.booking_id}`} subtitle={`Room: ${b.room_id}`} status={b.status} />
                <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                  <CalendarDays size={15} className="text-brand-500" />
                  <span className="tabular-nums">{b.check_in ? new Date(b.check_in).toLocaleDateString('en-CA') : ''}</span>
                  <span className="text-slate-400">→</span>
                  <span className="tabular-nums">{b.check_out ? new Date(b.check_out).toLocaleDateString('en-CA') : ''}</span>
                </div>
                <CardFooter amount={b.total_amount}>
                  {b.status === 'pending' && <ActionButton onClick={async () => { await axios.put(`http://localhost:4000/api/worker/bookings/${b.booking_id}/accept`); await loadData(hotelId) }}>Accept</ActionButton>}
                  {(b.status === 'accepted' || b.payment_id) &&
                    <PrimaryButton onClick={() => setConfirmPay({
                      title: `Booking #${b.booking_id}`,
                      amount: b.total_amount,
                      action: async () => {
                        if (b.payment_id) await markPaid(b.payment_id)
                        else {
                          await axios.put(`http://localhost:4000/api/worker/bookings/${b.booking_id}/paid`)
                          await loadData(hotelId)
                        }
                      },
                    })}>Paid</PrimaryButton>}
                </CardFooter>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Confirm Paid (portaled so animated ancestors can't become its containing block) */}
      {confirmPay && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/50 px-4 backdrop-blur-sm animate-fade-in"
          onClick={() => !paying && setConfirmPay(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 text-center shadow-2xl animate-scale-in"
            onClick={e => e.stopPropagation()}
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
              <CircleDollarSign size={28} />
            </div>
            <div>
              <h4 className="text-lg font-bold">Confirm payment</h4>
              <p className="mt-2 text-sm text-slate-600">
                Mark <span className="font-semibold text-slate-900">{confirmPay.title}</span> as paid
                (<span className="font-semibold text-slate-900">{formatMoney(confirmPay.amount)}</span>)? This cannot be undone.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ActionButton onClick={() => setConfirmPay(null)} disabled={paying}>Cancel</ActionButton>
              <PrimaryButton onClick={runConfirmedPay} disabled={paying}>
                {paying ? <><Spinner /> Saving…</> : 'Yes, mark paid'}
              </PrimaryButton>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  )
}

// Reusable components
function Card({ children }) {
  return (
    <div className="card card-hover flex flex-col gap-3 p-5">
      {children}
    </div>
  )
}

function CardHeader({ icon: Icon, title, subtitle, status }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="icon-tile h-10 w-10"><Icon size={18} /></span>
        <div>
          <div className="font-semibold text-slate-900">{title}</div>
          <div className="text-xs capitalize text-slate-500">{subtitle}</div>
        </div>
      </div>
      <StatusBadge status={status} />
    </div>
  )
}

function CardFooter({ amount, children }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
      <div>
        <div className="text-xs text-slate-500">Total</div>
        <div className="text-lg font-bold text-slate-900 tabular-nums">{formatMoney(amount)}</div>
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

function ActionButton({ children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} className="btn btn-secondary btn-sm">
      {children}
    </button>
  )
}

function PrimaryButton({ children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} className="btn btn-success btn-sm">
      {!disabled && <Check size={14} />}{children}
    </button>
  )
}
