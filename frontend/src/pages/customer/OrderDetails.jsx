import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import axios from 'axios'

export default function OrderDetails(){
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = async()=>{
    try {
      const { data } = await axios.get(`http://localhost:4000/api/customer/orders/${orderId}`)
      setOrder(data)
    } finally {
      setLoading(false)
    }
  }
  useEffect(()=>{ load() },[orderId])

  const cancel = async()=>{
    await axios.put(`http://localhost:4000/api/customer/orders/${orderId}/cancel`)
    await load()
  }

  if (loading) return <div>Loading...</div>
  if (!order) return <div className="rounded-md border border-slate-200 bg-white p-3">Order not found.</div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Order #{order.order_id}</h3>
        <span className="text-xs uppercase border border-slate-300 rounded px-2 py-1">{order.status}</span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
        <div className="text-sm">Total: Rs. {order.total_amount}</div>
        <div className="text-sm">Method: {order.pickup_method}</div>
        <div className="text-xs opacity-70">Items:</div>
        <ul className="text-sm list-disc pl-5 space-y-1">
          {Array.isArray(order.items) && order.items.map((it, idx)=> (
            <li key={idx}>{it.name} × {it.qty} — Rs. {it.price}</li>
          ))}
        </ul>
        <div className="flex justify-end pt-2 gap-2">
          {order.status==='pending' && (
            <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100" onClick={cancel}>Cancel</button>
          )}
          <Link to={`/customer/hotel/${order.hotel_id}`} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100">Back to Hotel</Link>
        </div>
      </div>
    </div>
  )
}
