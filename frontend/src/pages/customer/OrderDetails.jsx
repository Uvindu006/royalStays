import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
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

export default function OrderDetails(){
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = async()=>{
    try {
      const { data } = await axios.get(
        `http://localhost:4000/api/customer/orders/${orderId}`
      )
      setOrder(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(()=>{ load() },[orderId])

  const cancel = async()=>{
    await axios.put(
      `http://localhost:4000/api/customer/orders/${orderId}/cancel`
    )
    await load()
  }

  if (loading)
    return (
      <div className="flex justify-center py-10 text-slate-500 text-sm">
        Loading order details…
      </div>
    )

  if (!order)
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        Order not found.
      </div>
    )

  const statusColor =
    order.status === 'pending'
      ? 'bg-amber-100 text-amber-700'
      : order.status === 'cancelled'
      ? 'bg-rose-100 text-rose-700'
      : 'bg-emerald-100 text-emerald-700'

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">
          Order #{order.order_id}
        </h1>

        <span
          className={`rounded-full px-3 py-1 text-xs font-medium uppercase ${statusColor}`}
        >
          {order.status}
        </span>
      </div>

      {/* Order card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-slate-500">Total Amount</div>
            <div className="font-medium text-slate-800">
              Rs. {order.total_amount}
            </div>
          </div>

          <div>
            <div className="text-slate-500">Pickup Method</div>
            <div className="font-medium capitalize text-slate-800">
              {order.pickup_method}
            </div>
          </div>
        </div>

        {/* Items */}
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">
            Items
          </div>

          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {aggregateItems(order.items).map((it, idx)=> (
                <li
                  key={idx}
                  className="flex justify-between px-4 py-2 text-sm"
                >
                  <span className="text-slate-700">
                    {it.name} × {it.qty}
                  </span>
                  <span className="text-slate-600">
                    Rs. {it.price}
                  </span>
                </li>
            ))}
          </ul>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3">
          {order.status === 'pending' && (
            <button
              onClick={cancel}
              className="rounded-md border border-rose-300 text-rose-600 px-4 py-2 text-sm hover:bg-rose-50"
            >
              Cancel Order
            </button>
          )}

          <Link
            to={`/customer/hotel/${order.hotel_id}`}
            aria-label="Back to hotel"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white/70 backdrop-blur px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm hover:bg-indigo-50 hover:border-indigo-300 transition"
          >
            <span>←</span>
            <span>Back to hotel</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
