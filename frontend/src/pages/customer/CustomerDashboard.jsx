import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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

export default function CustomerDashboard(){
  const [hotels, setHotels] = useState([])
  const [tab, setTab] = useState('hotels')
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      const { data } = await axios.get('http://localhost:4000/api/customer/hotels')
      setHotels(data)
    })()
  },[])

  const Orders = ()=>{
    const [orders, setOrders] = useState([])
    const [loaded, setLoaded] = useState(false)

    useEffect(()=>{
      (async()=>{
        try {
          const uid = sessionStorage.getItem('user_id')
          if (!uid) return
          const { data } = await axios.get(
            `http://localhost:4000/api/customer/users/${uid}/orders`
          )
          setOrders(data)
        } finally {
          setLoaded(true)
        }
      })()
    },[])

    const cancel = async(order)=>{
      await axios.put(
        `http://localhost:4000/api/customer/orders/${order.order_id}/cancel`
      )
      const uid = sessionStorage.getItem('user_id')
      const { data } = await axios.get(
        `http://localhost:4000/api/customer/users/${uid}/orders`
      )
      setOrders(data)
    }

    const statusColor = s =>
      s === 'pending'
        ? 'bg-amber-100 text-amber-700'
        : s === 'cancelled'
        ? 'bg-rose-100 text-rose-700'
        : 'bg-emerald-100 text-emerald-700'

    return (
      <div className="space-y-5">
        <h2 className="text-lg font-semibold text-slate-800">My Orders</h2>

        {loaded && orders.length === 0 && (
          <EmptyState
            title="No existing orders"
            text="You don't have any orders at the moment. Pick a hotel to order food."
            onAction={()=>setTab('hotels')}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map(o=> (
            <div
              key={o.order_id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex justify-between items-center">
                <div className="font-medium">Order #{o.order_id}</div>
                <span className={`rounded-full px-2 py-0.5 text-xs ${statusColor(o.status)}`}>
                  {o.status}
                </span>
              </div>

              <div className="text-sm text-slate-700">
                Total: <span className="font-medium">Rs. {o.total_amount}</span>
              </div>

              <ul className="text-sm text-slate-600 list-disc pl-5 space-y-1">
                {aggregateItems(o.items).map((it, idx)=>(
                    <li key={idx}>
                      {it.name} × {it.qty} — Rs. {it.price}
                    </li>
                ))}
              </ul>

              {o.status === 'pending' && (
                <div className="text-right">
                  <button
                    onClick={()=>cancel(o)}
                    className="rounded-md border border-rose-300 text-rose-600 px-3 py-1.5 text-sm hover:bg-rose-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const Bookings = ()=>{
    const [bookings, setBookings] = useState([])
    const [loaded, setLoaded] = useState(false)
    const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-CA') : '')

    useEffect(()=>{
      (async()=>{
        try {
          const uid = sessionStorage.getItem('user_id')
          if (!uid) return
          const { data } = await axios.get(
            `http://localhost:4000/api/customer/users/${uid}/bookings`
          )
          setBookings(data)
        } finally {
          setLoaded(true)
        }
      })()
    },[])

    const cancelBooking = async(b)=>{
      await axios.put(
        `http://localhost:4000/api/customer/bookings/${b.booking_id}/cancel`
      )
      const uid = sessionStorage.getItem('user_id')
      const { data } = await axios.get(
        `http://localhost:4000/api/customer/users/${uid}/bookings`
      )
      setBookings(data)
    }

    return (
      <div className="space-y-5">
        <h2 className="text-lg font-semibold text-slate-800">My Bookings</h2>

        {loaded && bookings.length === 0 && (
          <EmptyState
            title="No existing bookings"
            text="You don't have any bookings at the moment. Pick a hotel to book a room."
            onAction={()=>setTab('hotels')}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bookings.map(b=> (
            <div
              key={b.booking_id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2"
            >
              <div className="flex justify-between items-center">
                <div className="font-medium">Booking #{b.booking_id}</div>
                <span className="rounded-full bg-indigo-100 text-indigo-700 px-2 py-0.5 text-xs">
                  {b.status}
                </span>
              </div>

              <div className="text-sm text-slate-700">
                Room: {b.room_number}
              </div>
              <div className="text-sm text-slate-600">
                {fmt(b.check_in)} → {fmt(b.check_out)}
              </div>

              {b.status === 'pending' && (
                <div className="text-right pt-2">
                  <button
                    onClick={()=>cancelBooking(b)}
                    className="rounded-md border border-rose-300 text-rose-600 px-3 py-1.5 text-sm hover:bg-rose-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-semibold text-slate-800">
          Customer Dashboard
        </h1>

        <div className="flex rounded-lg bg-slate-100 p-1">
          {['hotels','orders','bookings'].map(t=>(
            <button
              key={t}
              onClick={()=>setTab(t)}
              className={`px-4 py-1.5 text-sm rounded-md transition
                ${tab===t
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              {t.charAt(0).toUpperCase()+t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Top banner image per tab */}
      {(['hotels','orders','bookings'].includes(tab)) && (
        <div className="overflow-hidden rounded-xl">
          <img
            src={
              tab === 'hotels'
                ? 'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/2a/ac/aa/3f/enjoy-high-japanese-cuisine.jpg?w=800&h=400&s=1'
                : tab === 'orders'
                ? 'https://static01.nyt.com/images/2024/04/10/multimedia/10best-restaurants-chicago13-hpqj/08best-restaurants-chicago13-hpqj-superJumbo.jpg'
                : 'https://purs.com/wp-content/uploads/2023/01/OT_Zimmer_205_web_014-1024x683.jpg'
            }
            alt={
              tab === 'hotels'
                ? 'Hotels banner'
                : tab === 'orders'
                ? 'Orders banner'
                : 'Bookings banner'
            }
            className="w-full h-48 sm:h-64 md:h-72 lg:h-80 object-cover"
          />
        </div>
      )}

      {/* HOTELS */}
      {tab==='hotels' && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {hotels.map(h=> (
            <div
              key={h.hotel_id}
              onClick={()=>navigate(`/customer/hotel/${h.hotel_id}`,{ state:{ hotel:h } })}
              className="group cursor-pointer rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-lg transition overflow-hidden"
            >
              {/* Accent bar */}
              <div className="h-1 bg-gradient-to-r from-indigo-500 to-sky-500" />

              <div className="p-5 space-y-3">
                <div className="text-lg font-semibold text-slate-800 group-hover:text-indigo-600 transition">
                  {h.name}
                </div>

                <div className="text-sm text-slate-600">
                  {h.address}
                </div>

               
              </div>
            </div>
          ))}
        </div>
      )}

      {tab==='orders' && <Orders />}
      {tab==='bookings' && <Bookings />}
    </div>
  )
}

function EmptyState({ title, text, onAction }){
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center space-y-2">
      <div className="font-medium text-slate-800">{title}</div>
      <div className="text-sm text-slate-500">{text}</div>
      {onAction && (
        <button
          onClick={onAction}
          className="mt-2 rounded-md bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700"
        >
          Browse hotels
        </button>
      )}
    </div>
  )
}
