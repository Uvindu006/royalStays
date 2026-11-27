import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import axios from 'axios'
import { ArrowLeft, PackageCheck, Truck, UtensilsCrossed, Wallet } from 'lucide-react'
import { EmptyState, PageLoader, Spinner, StatusBadge, formatMoney } from '../../ui/index.jsx'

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
  const [cancelling, setCancelling] = useState(false)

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
    setCancelling(true)
    try {
      await axios.put(
        `http://localhost:4000/api/customer/orders/${orderId}/cancel`
      )
      await load()
    } finally {
      setCancelling(false)
    }
  }

  if (loading) return <PageLoader label="Loading order details…" />

  if (!order)
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState icon={UtensilsCrossed} title="Order not found." />
      </div>
    )

  const PickupIcon = order.pickup_method === 'delivery' ? Truck : PackageCheck

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to={`/customer/hotel/${order.hotel_id}`} state={{ tab: 'foods' }} aria-label="Back to foods" className="btn btn-ghost btn-sm -ml-3 group">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
        Back to foods
      </Link>

      <div className="card overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-brand-50 to-white px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="icon-tile"><UtensilsCrossed size={20} /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Food order</p>
              <h1 className="text-xl font-bold">Order #{order.order_id}</h1>
            </div>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <div className="space-y-6 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="panel flex items-center gap-3 p-4">
              <Wallet size={20} className="text-brand-500" />
              <div>
                <div className="text-xs text-slate-500">Total Amount</div>
                <div className="font-bold text-slate-900 tabular-nums">{formatMoney(order.total_amount)}</div>
              </div>
            </div>
            <div className="panel flex items-center gap-3 p-4">
              <PickupIcon size={20} className="text-brand-500" />
              <div>
                <div className="text-xs text-slate-500">Pickup Method</div>
                <div className="font-bold capitalize text-slate-900">{order.pickup_method}</div>
              </div>
            </div>
          </div>

          {/* Items */}
          <div>
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Items</div>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 stagger">
              {aggregateItems(order.items).map((it, idx)=> (
                <li key={idx} className="flex justify-between px-4 py-3 text-sm transition-colors hover:bg-slate-50">
                  <span className="text-slate-700">
                    {it.name} <span className="text-slate-400">× {it.qty}</span>
                  </span>
                  <span className="font-medium text-slate-700 tabular-nums">{formatMoney(it.price)}</span>
                </li>
              ))}
              <li className="flex justify-between bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(order.total_amount)}</span>
              </li>
            </ul>
          </div>

          {/* Actions */}
          {order.status === 'pending' && (
            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button onClick={cancel} disabled={cancelling} className="btn btn-soft-danger">
                {cancelling && <Spinner />} Cancel Order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
