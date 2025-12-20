import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Payments(){
  const [tab, setTab] = useState('orders') // 'orders' | 'bookings'
  const [hotelId, setHotelId] = useState(null)
  const [orders, setOrders] = useState([])
  const [bookings, setBookings] = useState([])

  useEffect(()=>{
    (async()=>{
      let hid = localStorage.getItem('hotel_id')
      if (!hid) {
        const uid = localStorage.getItem('user_id')
        if (uid) {
          const { data } = await axios.get(`http://localhost:4000/api/worker/my-hotel/${uid}`)
          if (data.hotel_id) {
            hid = String(data.hotel_id)
            localStorage.setItem('hotel_id', hid)
          }
        }
      }
      if (hid) {
        setHotelId(hid)
        await loadData(hid)
      }
    })()
  },[])

  const loadData = async(hid)=>{
    try {
      const { data: o } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/orders`)
      setOrders(o)
    } catch {}
    try {
      const { data: b } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/bookings`)
      setBookings(b)
    } catch {}
  }

  const acceptOrder = async (order)=>{
    await axios.put(`http://localhost:4000/api/worker/orders/${order.order_id}/accept`)
    await loadData(hotelId)
  }
  const markPaid = async (paymentId)=>{
    await axios.put(`http://localhost:4000/api/worker/payments/${paymentId}/paid`)
    await loadData(hotelId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Payments</h3>
        <div className="flex gap-2">
          <button className={`rounded-md border border-[var(--border)] px-3 py-1.5 text-sm ${tab==='orders'?'bg-[#0e1426]':''}`} onClick={()=>setTab('orders')}>Orders</button>
          <button className={`rounded-md border border-[var(--border)] px-3 py-1.5 text-sm ${tab==='bookings'?'bg-[#0e1426]':''}`} onClick={()=>setTab('bookings')}>Bookings</button>
        </div>
      </div>

      {tab==='orders' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map(o=> (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 space-y-2" key={o.order_id}>
              <div className="flex items-center justify-between">
                <div className="font-medium">Order #{o.order_id}</div>
                <span className="text-xs uppercase border border-[var(--border)] rounded px-2 py-1">{o.status}</span>
              </div>
              <div className="text-sm">Total: Rs. {o.total_amount}</div>
              <div className="text-xs opacity-70">Method: {o.pickup_method}</div>
              <div className="text-xs opacity-70">Items:</div>
              <ul className="text-sm list-disc pl-5 space-y-1">
                {Array.isArray(o.items) && o.items.map((it, idx)=> (
                  <li key={idx}>{it.name} × {it.qty} — Rs. {it.price}</li>
                ))}
              </ul>
              <div className="flex justify-end gap-2 pt-2">
                {o.status==='pending' && (
                  <button className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm" onClick={()=>acceptOrder(o)}>Accept</button>
                )}
                {(o.status==='accepted' || o.payment_id) && (
                  <button className="rounded-md bg-[var(--primary)] px-3 py-1.5 text-sm text-white" onClick={async()=>{
                    if (o.payment_id) {
                      await markPaid(o.payment_id)
                    } else {
                      await axios.put(`http://localhost:4000/api/worker/orders/${o.order_id}/paid`)
                      await loadData(hotelId)
                    }
                  }}>Paid</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab==='bookings' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bookings.map(b=> (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 space-y-2" key={b.booking_id}>
              <div className="flex items-center justify-between">
                <div className="font-medium">Booking #{b.booking_id}</div>
                <span className="text-xs uppercase border border-[var(--border)] rounded px-2 py-1">{b.status}</span>
              </div>
              <div className="text-sm">Room: {b.room_id}</div>
              <div className="text-sm">Amount: Rs. {b.total_amount}</div>
              <div className="text-xs opacity-70">Check-in: {b.check_in ? new Date(b.check_in).toLocaleDateString('en-CA') : ''}</div>
              <div className="text-xs opacity-70">Check-out: {b.check_out ? new Date(b.check_out).toLocaleDateString('en-CA') : ''}</div>
              <div className="flex justify-end gap-2 pt-2">
                {b.status==='pending' && (
                  <button className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm" onClick={async()=>{ await axios.put(`http://localhost:4000/api/worker/bookings/${b.booking_id}/accept`); await loadData(hotelId) }}>Accept</button>
                )}
                {(b.status==='accepted' || b.payment_id) && (
                  <button className="rounded-md bg-[var(--primary)] px-3 py-1.5 text-sm text-white" onClick={async()=>{
                    if (b.payment_id) {
                      await markPaid(b.payment_id)
                    } else {
                      await axios.put(`http://localhost:4000/api/worker/bookings/${b.booking_id}/paid`)
                      await loadData(hotelId)
                    }
                  }}>Paid</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
