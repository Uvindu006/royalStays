import { useEffect, useState } from 'react'
import axios from 'axios'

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

  useEffect(() => {
    (async () => {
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
      alert(error.response?.data?.error || 'Failed to mark as paid.')
    } finally {
      setPaying(false)
    }
  }

  return (
    <div className="space-y-6">

      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-gray-900">Payments</h3>
        <div className="flex gap-2">
          <TabButton active={tab === 'orders'} onClick={() => setTab('orders')}>Orders</TabButton>
          <TabButton active={tab === 'bookings'} onClick={() => setTab('bookings')}>Bookings</TabButton>
        </div>
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map(o => (
            <Card key={o.order_id}>
              <CardHeader title={`Order #${o.order_id}`} status={o.status} />
              <div className="text-sm text-gray-700">Total: Rs. {o.total_amount}</div>
              <div className="text-xs text-gray-500">Method: {o.pickup_method}</div>
              <div className="text-xs text-gray-500">Items:</div>
              <ul className="list-disc list-inside text-sm space-y-1">
                {aggregateItems(o.items).map((it, idx) => (
                  <li key={idx}>{it.name} × {it.qty} — Rs. {it.price}</li>
                ))}
              </ul>
              <div className="flex justify-end gap-2 pt-3">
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
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Bookings Tab */}
      {tab === 'bookings' && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {bookings.map(b => (
            <Card key={b.booking_id}>
              <CardHeader title={`Booking #${b.booking_id}`} status={b.status} />
              <div className="text-sm text-gray-700">Room: {b.room_id}</div>
              <div className="text-sm text-gray-700">Amount: Rs. {b.total_amount}</div>
              <div className="text-xs text-gray-500">Check-in: {b.check_in ? new Date(b.check_in).toLocaleDateString('en-CA') : ''}</div>
              <div className="text-xs text-gray-500">Check-out: {b.check_out ? new Date(b.check_out).toLocaleDateString('en-CA') : ''}</div>
              <div className="flex justify-end gap-2 pt-3">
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
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Confirm Paid */}
      {confirmPay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => !paying && setConfirmPay(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h4 className="text-lg font-semibold text-gray-900">Confirm payment</h4>
            <p className="text-sm text-gray-700">
              Mark <span className="font-medium">{confirmPay.title}</span> as paid
              (Rs. {confirmPay.amount})? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <ActionButton onClick={() => setConfirmPay(null)} disabled={paying}>Cancel</ActionButton>
              <PrimaryButton onClick={runConfirmedPay} disabled={paying}>
                {paying ? 'Saving…' : 'Yes, mark paid'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

// Reusable components
function TabButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-medium border transition
        ${active
          ? 'bg-blue-600 text-white border-blue-600'
          : 'bg-white text-gray-700 border-slate-300 hover:bg-gray-100'}
      `}
    >
      {children}
    </button>
  )
}

function Card({ children }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:shadow-md transition space-y-2">
      {children}
    </div>
  )
}

function CardHeader({ title, status }) {
  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-700',
    accepted: 'bg-blue-100 text-blue-700',
    paid: 'bg-green-100 text-green-700',
  }
  return (
    <div className="flex items-center justify-between mb-2">
      <div className="font-medium text-gray-900">{title}</div>
      <span className={`px-3 py-1 text-xs font-semibold rounded-full uppercase ${statusColors[status] || 'bg-slate-100 text-slate-700'}`}>
        {status}
      </span>
    </div>
  )
}

function ActionButton({ children, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm hover:bg-slate-50 transition disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function PrimaryButton({ children, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50"
    >
      {children}
    </button>
  )
}
