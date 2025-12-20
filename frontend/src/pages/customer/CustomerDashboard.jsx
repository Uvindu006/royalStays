import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

export default function CustomerDashboard(){
  const [hotels, setHotels] = useState([])
  const [tab, setTab] = useState('hotels') // 'hotels' | 'orders' | 'bookings'
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      const { data } = await axios.get('http://localhost:4000/api/customer/hotels')
      setHotels(data)
    })()
  },[])

  function Rooms({ hotel }){
    const [rooms, setRooms] = useState([])
    const user_id = localStorage.getItem('user_id')
    const [dates, setDates] = useState({ in:'2025-12-07', out:'2025-12-08' })
    const [openId, setOpenId] = useState(null)
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3 grid sm:grid-cols-2 gap-2 items-end">
          <div className="space-y-1">
            <label className="text-sm">Check-in</label>
            <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" type="date" value={dates.in} onChange={e=>setDates({...dates,in:e.target.value})} />
          </div>
          <div className="space-y-1">
            <label className="text-sm">Check-out</label>
            <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" type="date" value={dates.out} onChange={e=>setDates({...dates,out:e.target.value})} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map(r=> (
            <div className="rounded-lg border border-slate-200 bg-white" key={r.room_id}>
              <button className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50" onClick={()=>setOpenId(openId===r.room_id?null:r.room_id)}>
                <span className="font-medium">Room {r.room_number}</span>
                <span className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs uppercase tracking-wide">{formatStatus(r.status)}</span>
              </button>
              {openId===r.room_id && (
                <div className="p-3 space-y-2 border-t border-slate-200 text-sm">
                  <div>Bed: {r.bed_type}</div>
                  <div className="text-slate-600">Rs. {r.price}</div>
                  <div className="flex justify-end">
                    <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50" disabled={r.status!=='available'} onClick={()=>book(r.room_id)}>Book</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }
  const Orders = ()=>{
    const [orders, setOrders] = useState([])
    useEffect(()=>{
      (async()=>{
        const uid = localStorage.getItem('user_id')
        if (!uid) return
        const { data } = await axios.get(`http://localhost:4000/api/customer/users/${uid}/orders`)
        setOrders(data)
      })()
    },[])
    const cancel = async(order)=>{
      await axios.put(`http://localhost:4000/api/customer/orders/${order.order_id}/cancel`)
      const uid = localStorage.getItem('user_id')
      const { data } = await axios.get(`http://localhost:4000/api/customer/users/${uid}/orders`)
      setOrders(data)
    }
    return (
      <div className="space-y-4">
        <div className="flex items-center">
          <h2 className="text-xl font-semibold">My Orders</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map(o=> (
            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2" key={o.order_id}>
              <div className="flex items-center justify-between">
                <div className="font-medium">Order #{o.order_id}</div>
                <span className="text-xs uppercase border border-slate-300 rounded px-2 py-1">{o.status}</span>
              </div>
              <div className="text-sm">Total: Rs. {o.total_amount}</div>
              <div className="text-xs opacity-70">Items:</div>
              <ul className="text-sm list-disc pl-5 space-y-1">
                {Array.isArray(o.items) && o.items.map((it, idx)=> (
                  <li key={idx}>{it.name} × {it.qty} — Rs. {it.price}</li>
                ))}
              </ul>
              <div className="flex justify-end pt-2">
                {o.status==='pending' && (
                  <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100" onClick={()=>cancel(o)}>Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const Bookings = ()=>{
    const [bookings, setBookings] = useState([])
    useEffect(()=>{
      (async()=>{
        const uid = localStorage.getItem('user_id')
        if (!uid) return
        const { data } = await axios.get(`http://localhost:4000/api/customer/users/${uid}/bookings`)
        setBookings(data)
      })()
    },[])
    const cancelBooking = async(booking)=>{
      await axios.put(`http://localhost:4000/api/customer/bookings/${booking.booking_id}/cancel`)
      const uid = localStorage.getItem('user_id')
      if (!uid) return
      const { data } = await axios.get(`http://localhost:4000/api/customer/users/${uid}/bookings`)
      setBookings(data)
    }
    return (
      <div className="space-y-4">
        <div className="flex items-center">
          <h2 className="text-xl font-semibold">My Bookings</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bookings.map(b=> (
            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2" key={b.booking_id}>
              <div className="flex items-center justify-between">
                <div className="font-medium">Booking #{b.booking_id}</div>
                <span className="text-xs uppercase border border-slate-300 rounded px-2 py-1">{b.status}</span>
              </div>
              <div className="text-sm">Room: {b.room_number}</div>
              <div className="text-sm">Check-in: {b.check_in ? new Date(b.check_in).toLocaleDateString('en-CA') : ''}</div>
              <div className="text-sm">Check-out: {b.check_out ? new Date(b.check_out).toLocaleDateString('en-CA') : ''}</div>
              <div className="flex justify-end pt-2">
                {b.status==='pending' && (
                  <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100" onClick={()=>cancelBooking(b)}>Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Customer</h2>
        <div className="flex gap-2">
          <button className={`rounded-md border border-slate-300 px-3 py-1.5 text-sm ${tab==='hotels'?'bg-slate-100':''}`} onClick={()=>setTab('hotels')}>Hotels</button>
          <button className={`rounded-md border border-slate-300 px-3 py-1.5 text-sm ${tab==='orders'?'bg-slate-100':''}`} onClick={()=>setTab('orders')}>Orders</button>
          <button className={`rounded-md border border-slate-300 px-3 py-1.5 text-sm ${tab==='bookings'?'bg-slate-100':''}`} onClick={()=>setTab('bookings')}>Bookings</button>
        </div>
      </div>
      {tab==='hotels' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hotels.map(h=> (
            <div className="rounded-lg border border-slate-200 bg-white p-3 cursor-pointer hover:bg-slate-100" key={h.hotel_id} onClick={()=>{ navigate(`/customer/hotel/${h.hotel_id}`, { state: { hotel: h } }) }}>
              <div className="font-medium">{h.name}</div>
              <div className="text-sm text-slate-600">{h.address}</div>
            </div>
          ))}
        </div>
      )}
      {tab==='orders' && <Orders />}
      {tab==='bookings' && <Bookings />}
    </div>
  )
}

