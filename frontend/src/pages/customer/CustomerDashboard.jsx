import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowRight, BedDouble, Building2, CalendarDays, Hotel, MapPin, Receipt, UtensilsCrossed } from 'lucide-react'
import { CardSkeleton, EmptyState, StatusBadge, Tabs, formatMoney } from '../../ui/index.jsx'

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

const banners = {
  hotels: {
    image: 'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/2a/ac/aa/3f/enjoy-high-japanese-cuisine.jpg?w=1400&h=600&s=1',
    eyebrow: 'Explore',
    title: 'Find your next royal stay',
    text: 'Browse hotels, book rooms and order from their kitchens in a few taps.',
  },
  orders: {
    image: 'https://static01.nyt.com/images/2024/04/10/multimedia/10best-restaurants-chicago13-hpqj/08best-restaurants-chicago13-hpqj-superJumbo.jpg',
    eyebrow: 'Dining',
    title: 'Your food orders',
    text: 'Track what you ordered and cancel anything that is still pending.',
  },
  bookings: {
    image: 'https://purs.com/wp-content/uploads/2023/01/OT_Zimmer_205_web_014-1024x683.jpg',
    eyebrow: 'Stays',
    title: 'Your room bookings',
    text: 'Every reservation you have made, all in one place.',
  },
}

export default function CustomerDashboard(){
  const [hotels, setHotels] = useState([])
  const [hotelsLoaded, setHotelsLoaded] = useState(false)
  const [tab, setTab] = useState('hotels')
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      try {
        const { data } = await axios.get('http://localhost:4000/api/customer/hotels')
        setHotels(data)
      } finally {
        setHotelsLoaded(true)
      }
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

    return (
      <div className="space-y-5">
        {loaded && orders.length === 0 && (
          <EmptyState
            icon={Receipt}
            title="No existing orders"
            text="You don't have any orders at the moment. Pick a hotel to order food."
            action={<BrowseButton onClick={()=>setTab('hotels')} />}
          />
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
          {!loaded && <CardSkeleton />}
          {orders.map(o=> (
            <div
              key={o.order_id}
              onClick={()=>navigate(`/customer/order/${o.order_id}`)}
              className="card card-hover flex cursor-pointer flex-col p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="icon-tile"><UtensilsCrossed size={20} /></span>
                  <div>
                    <div className="font-semibold text-slate-900">Order #{o.order_id}</div>
                    <div className="text-xs text-slate-500">{aggregateItems(o.items).length} item type(s)</div>
                  </div>
                </div>
                <StatusBadge status={o.status} />
              </div>

              <ul className="mt-4 flex-1 space-y-1.5 border-t border-dashed border-slate-200 pt-4 text-sm">
                {aggregateItems(o.items).map((it, idx)=>(
                  <li key={idx} className="flex justify-between gap-3 text-slate-600">
                    <span>{it.name} <span className="text-slate-400">× {it.qty}</span></span>
                    <span className="tabular-nums">{formatMoney(it.price)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <div className="text-xs text-slate-500">Total</div>
                  <div className="text-lg font-bold text-slate-900 tabular-nums">{formatMoney(o.total_amount)}</div>
                </div>
                {o.status === 'pending' && (
                  <button onClick={e=>{ e.stopPropagation(); cancel(o) }} className="btn btn-soft-danger btn-sm">
                    Cancel
                  </button>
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
        {loaded && bookings.length === 0 && (
          <EmptyState
            icon={BedDouble}
            title="No existing bookings"
            text="You don't have any bookings at the moment. Pick a hotel to book a room."
            action={<BrowseButton onClick={()=>setTab('hotels')} />}
          />
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
          {!loaded && <CardSkeleton />}
          {bookings.map(b=> (
            <div
              key={b.booking_id}
              onClick={()=>navigate(`/customer/booking/${b.booking_id}`)}
              className="card card-hover group flex cursor-pointer flex-col p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="icon-tile"><BedDouble size={20} /></span>
                  <div>
                    <div className="font-semibold text-slate-900">Booking #{b.booking_id}</div>
                    <div className="text-xs text-slate-500">Room {b.room_number}</div>
                  </div>
                </div>
                <StatusBadge status={b.status} />
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                <CalendarDays size={16} className="text-brand-500" />
                <span className="tabular-nums">{fmt(b.check_in)}</span>
                <ArrowRight size={14} className="text-slate-400" />
                <span className="tabular-nums">{fmt(b.check_out)}</span>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-brand-600 opacity-0 transition-opacity group-hover:opacity-100">
                  View details →
                </span>
                {b.status === 'pending' && (
                  <button
                    onClick={e=>{ e.stopPropagation(); cancelBooking(b) }}
                    className="btn btn-soft-danger btn-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const banner = banners[tab]

  return (
    <div className="space-y-8">
      {/* Hero banner per tab */}
      <div className="relative overflow-hidden rounded-3xl bg-brand-950 shadow-xl shadow-brand-900/20">
        <img
          key={tab}
          src={banner.image}
          alt={`${tab} banner`}
          className="absolute inset-0 h-full w-full object-cover opacity-80 animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950/90 via-brand-950/55 to-transparent" />
        <div key={`${tab}-text`} className="relative flex min-h-56 flex-col justify-end p-6 sm:min-h-72 sm:p-10 stagger">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-300">{banner.eyebrow}</p>
          <h1 className="mt-2 max-w-xl font-display text-3xl font-bold text-white sm:text-4xl">{banner.title}</h1>
          <p className="mt-2 max-w-lg text-sm text-white/75 sm:text-base">{banner.text}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-bold">Customer Dashboard</h2>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'hotels', label: 'Hotels', icon: Hotel },
            { value: 'orders', label: 'Orders', icon: Receipt },
            { value: 'bookings', label: 'Bookings', icon: BedDouble },
          ]}
        />
      </div>

      {/* HOTELS */}
      {tab==='hotels' && (
        <>
          {hotelsLoaded && hotels.length === 0 && (
            <EmptyState icon={Building2} title="No hotels yet" text="Hotels will appear here as soon as owners list them." />
          )}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 stagger">
            {!hotelsLoaded && <CardSkeleton />}
            {hotels.map(h=> (
              <div
                key={h.hotel_id}
                role="button"
                tabIndex={0}
                onClick={()=>navigate(`/customer/hotel/${h.hotel_id}`,{ state:{ hotel:h } })}
                onKeyDown={e=>{ if (e.key === 'Enter') navigate(`/customer/hotel/${h.hotel_id}`,{ state:{ hotel:h } }) }}
                className="card card-hover group overflow-hidden outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
              >
                <div className="relative h-32 overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950">
                  <div className="absolute -right-6 -top-10 h-36 w-36 rounded-full bg-gold-300/20 blur-2xl transition-transform duration-500 group-hover:scale-125" />
                  <div className="absolute -bottom-12 left-4 h-32 w-32 rounded-full bg-brand-400/30 blur-2xl" />
                  <Building2
                    size={92}
                    strokeWidth={1}
                    className="absolute -bottom-3 right-4 text-white/15 transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-105"
                  />
                  <span className="absolute bottom-4 left-5 grid h-12 w-12 place-items-center rounded-xl bg-white/95 font-display text-xl font-bold text-brand-800 shadow-lg">
                    {h.name?.charAt(0).toUpperCase()}
                  </span>
                </div>

                <div className="space-y-2 p-5">
                  <div className="text-lg font-bold text-slate-900 transition-colors group-hover:text-brand-700">
                    {h.name}
                  </div>
                  <div className="flex items-start gap-1.5 text-sm text-slate-500">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-gold-500" />
                    {h.address}
                  </div>
                  <div className="flex items-center gap-1.5 pt-2 text-sm font-semibold text-brand-600">
                    View hotel
                    <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1.5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab==='orders' && <Orders />}
      {tab==='bookings' && <Bookings />}
    </div>
  )
}

function BrowseButton({ onClick }){
  return (
    <button onClick={onClick} className="btn btn-primary">
      <Hotel size={16} /> Browse hotels
    </button>
  )
}
