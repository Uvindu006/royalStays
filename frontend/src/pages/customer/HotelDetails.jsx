import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useParams, Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import {
  ArrowLeft, BedDouble, Bike, CalendarDays, ChevronDown, MapPin, Minus, Plus, Search, ShoppingBag, Store, Trash2,
  UtensilsCrossed, X,
} from 'lucide-react'
import { Alert, EmptyState, Spinner, StatusBadge, Tabs, formatMoney } from '../../ui/index.jsx'

const formatDateInput = date => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const addDays = (dateString, days) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return ''
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return formatDateInput(date)
}

export default function HotelDetails(){
  const { hotelId } = useParams()
  const location = useLocation()
  const hotelFromState = location.state?.hotel
  const [hotel, setHotel] = useState(hotelFromState || { hotel_id: Number(hotelId) })
  const [tab, setTab] = useState(location.state?.tab === 'rooms' ? 'rooms' : 'foods')
  // One-time message passed in by the previous page (e.g. after cancelling a booking)
  const [message, setMessage] = useState(location.state?.message || '')
  const navigate = useNavigate()

  useEffect(()=>{
    // Drop the message from history so it doesn't reappear on refresh
    if (location.state?.message) {
      navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } })
    }
  },[])

  useEffect(()=>{
    if(!hotelFromState && hotelId){
      (async()=>{
        try{
          const { data } = await axios.get('http://localhost:4000/api/customer/hotels')
          const found = data.find(h => String(h.hotel_id) === String(hotelId))
          if(found) setHotel(found)
        }catch(e){}
      })()
    }
  },[hotelId])

  return (
    <div className="space-y-6">
      <Link to="/customer" aria-label="Back to hotels" className="btn btn-ghost btn-sm -ml-3 group">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
        Back to hotels
      </Link>

      {message && <Alert tone="error" onDismiss={()=>setMessage('')}>{message}</Alert>}

      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-6 text-white shadow-xl shadow-brand-900/20 sm:p-8">
        <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-gold-300/20 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-brand-400/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/95 font-display text-3xl font-bold text-brand-800 shadow-lg animate-scale-in">
              {(hotel?.name || 'H').charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-300">Hotel</p>
              <h1 className="font-display text-3xl font-bold text-white">{hotel?.name || `Hotel #${hotelId}`}</h1>
              {hotel?.address && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-white/70">
                  <MapPin size={14} /> {hotel.address}
                </p>
              )}
            </div>
          </div>

          <Tabs
            value={tab}
            onChange={setTab}
            className="tabs-dark"
            tabs={[
              { value: 'foods', label: 'Foods', icon: UtensilsCrossed },
              { value: 'rooms', label: 'Rooms', icon: BedDouble },
            ]}
          />
        </div>
      </div>

      {/* Content */}
      <div key={tab} className="animate-fade-up">
        {tab==='foods' && <Foods hotel={{ hotel_id: hotel?.hotel_id }} />}
        {tab==='rooms' && <Rooms hotel={{ hotel_id: hotel?.hotel_id }} />}
      </div>
    </div>
  )
}

const PICKUP_METHODS = [
  { value: 'pickup', label: 'Pickup', text: 'Collect it from the hotel', icon: Store },
  { value: 'delivery', label: 'Delivery', text: 'Bring it to my room', icon: Bike },
]

function Foods({ hotel }){
  const [foods, setFoods] = useState([])
  const [loaded, setLoaded] = useState(false)
  // One entry per dish: { ...food, qty }
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [pickup_method, setPickup] = useState('pickup')
  const [ordering, setOrdering] = useState(false)
  const [error, setError] = useState('')
  const user_id = sessionStorage.getItem('user_id')
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      try {
        const { data } = await axios.get(
          `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/foods`
        )
        setFoods(data)
      } finally {
        setLoaded(true)
      }
    })()
  },[hotel])

  // Close the cart when it empties or Escape is pressed
  useEffect(()=>{
    if (!cart.length) setCartOpen(false)
  },[cart.length])

  useEffect(()=>{
    if (!cartOpen) return
    const onKey = e => { if (e.key === 'Escape' && !ordering) setCartOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  },[cartOpen, ordering])

  const addToCart = food => setCart(current =>
    current.some(c => c.food_id === food.food_id)
      ? current.map(c => c.food_id === food.food_id ? { ...c, qty: c.qty + 1 } : c)
      : [...current, { ...food, qty: 1 }]
  )

  const changeQty = (food_id, delta) => setCart(current =>
    current
      .map(c => c.food_id === food_id ? { ...c, qty: c.qty + delta } : c)
      .filter(c => c.qty > 0)
  )

  const removeFromCart = food_id => setCart(current => current.filter(c => c.food_id !== food_id))

  const order = async()=>{
    setOrdering(true)
    setError('')
    try {
      const items = cart.map(c=>({ food_id: c.food_id, quantity: c.qty }))
      const { data } = await axios.post(
        `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/orders`,
        { user_id, items, pickup_method }
      )
      setCart([])
      navigate(`/customer/order/${data.order_id}`)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Failed to place the order.')
    } finally {
      setOrdering(false)
    }
  }

  const inCart = id => cart.find(c => c.food_id === id)?.qty || 0
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0)
  const cartTotal = cart.reduce((sum, c) => sum + (Number(c.price) || 0) * c.qty, 0)

  return (
    <div className="space-y-6 pb-28">
      {loaded && foods.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="No dishes yet" text="This hotel hasn't added any food items." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {foods.map(f=> {
          const count = inCart(f.food_id)
          return (
            <div key={f.food_id} className="card card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="icon-tile bg-gradient-to-br from-gold-50 to-gold-100 text-gold-600 shadow-[inset_0_0_0_1px_rgb(209_139_29/0.15)]">
                  <UtensilsCrossed size={20} />
                </span>
                {count > 0 && (
                  <span key={count} className="badge badge-brand animate-bump">{count} in cart</span>
                )}
              </div>
              <div className="mt-4 flex-1">
                <div className="font-semibold text-slate-900">{f.food_name}</div>
                <div className="mt-1 text-lg font-bold text-brand-700 tabular-nums">{formatMoney(f.price)}</div>
              </div>
              <button
                onClick={()=>addToCart(f)}
                className="btn btn-secondary btn-block mt-4"
              >
                <Plus size={16} /> Add to cart
              </button>
            </div>
          )
        })}
      </div>

      {/* Floating cart bar (portaled so animated ancestors can't become its containing block) */}
      {createPortal(
      <div className="fixed inset-x-0 bottom-4 z-30 px-4">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-brand-950/95 p-3 pl-5 text-white shadow-2xl shadow-brand-950/40 backdrop-blur-xl animate-fade-up">
          <div className="flex items-center gap-3">
            <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-white/10">
              <ShoppingBag size={19} className="text-gold-300" />
              {cartCount > 0 && (
                <span
                  key={cartCount}
                  className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[11px] font-bold text-brand-950 animate-bump"
                >
                  {cartCount}
                </span>
              )}
            </span>
            <div className="leading-tight">
              <div className="text-xs text-white/60">Cart items: {cartCount}</div>
              <div className="font-bold tabular-nums">{formatMoney(cartTotal)}</div>
            </div>
          </div>

          <button
            onClick={()=>{ setError(''); setCartOpen(true) }}
            disabled={!cart.length}
            className="btn btn-gold"
          >
            <ShoppingBag size={16} /> View cart
          </button>
        </div>
      </div>,
      document.body
      )}

      {/* Cart dialog */}
      {cartOpen && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/50 px-4 backdrop-blur-sm animate-fade-in"
          onClick={() => !ordering && setCartOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl bg-white shadow-2xl animate-scale-in"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <h4 id="cart-title" className="flex items-center gap-2 text-lg font-bold">
                <ShoppingBag size={20} className="text-brand-600" /> Your cart
              </h4>
              <button
                type="button"
                onClick={()=>setCartOpen(false)}
                disabled={ordering}
                aria-label="Close cart"
                className="-m-1 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Items */}
              <ul className="divide-y divide-slate-100">
                {cart.map(c => (
                  <li key={c.food_id} className="flex items-center gap-3 py-3 first:pt-0">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-900">{c.food_name}</div>
                      <div className="text-xs text-slate-500 tabular-nums">{formatMoney(c.price)} each</div>
                    </div>

                    <div className="flex items-center rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={()=>changeQty(c.food_id, -1)}
                        disabled={ordering}
                        aria-label={`Decrease ${c.food_name}`}
                        className="grid h-8 w-8 place-items-center rounded-l-xl text-slate-600 transition hover:bg-slate-100"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={()=>changeQty(c.food_id, 1)}
                        disabled={ordering}
                        aria-label={`Increase ${c.food_name}`}
                        className="grid h-8 w-8 place-items-center rounded-r-xl text-slate-600 transition hover:bg-slate-100"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <div className="w-24 text-right font-bold text-slate-900 tabular-nums">
                      {formatMoney((Number(c.price) || 0) * c.qty)}
                    </div>

                    <button
                      type="button"
                      onClick={()=>removeFromCart(c.food_id)}
                      disabled={ordering}
                      aria-label={`Remove ${c.food_name}`}
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Delivery method */}
              <div>
                <div className="label">Delivery method</div>
                <div role="radiogroup" className="grid grid-cols-2 gap-3">
                  {PICKUP_METHODS.map(({ value, label, text, icon: Icon }) => {
                    const selected = pickup_method === value
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={()=>setPickup(value)}
                        disabled={ordering}
                        className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${
                          selected
                            ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${selected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          <Icon size={18} />
                        </span>
                        <span>
                          <span className="block font-semibold text-slate-900">{label}</span>
                          <span className="block text-xs text-slate-500">{text}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {error && <Alert tone="error" onDismiss={()=>setError('')}>{error}</Alert>}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
              <div>
                <div className="text-xs text-slate-500">Total</div>
                <div className="text-xl font-bold text-slate-900 tabular-nums">{formatMoney(cartTotal)}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={()=>setCartOpen(false)}
                  disabled={ordering}
                  className="btn btn-secondary"
                >
                  <Plus size={16} /> Add items
                </button>
                <button
                  onClick={order}
                  disabled={!cart.length || ordering}
                  className="btn btn-gold"
                >
                  {ordering ? <><Spinner /> Placing…</> : 'Place order'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

function Rooms({ hotel }){
  const [rooms, setRooms] = useState([])
  const [searched, setSearched] = useState(false)
  const user_id = sessionStorage.getItem('user_id')
  const [dates, setDates] = useState(() => {
    const now = new Date()
    const today = formatDateInput(now)
    return { in: today, out: addDays(today, 1) }
  })
  const [openId, setOpenId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const today = formatDateInput(new Date())
  const datesAreValid = Boolean(dates.in && dates.out && dates.out > dates.in)

  const changeDate = (type, value) => {
    setDates(current => {
      if (type === 'in') {
        return {
          in: value,
          out: !current.out || current.out <= value ? addDays(value, 1) : current.out
        }
      }
      return { ...current, out: value }
    })
    setRooms([])
    setSearched(false)
    setOpenId(null)
    setError('')
  }

  const fetchRooms = async()=>{
    if (!datesAreValid) {
      setError('Check-out must be after check-in.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        check_in: dates.in,
        check_out: dates.out
      }).toString()

      const { data } = await axios.get(
        `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/rooms?${params}`
      )
      setRooms(data)
      setSearched(true)
    } catch (requestError) {
      setRooms([])
      setError(requestError.response?.data?.error || 'Failed to check room availability.')
    } finally {
      setLoading(false)
    }
  }

  const book = async(room_id)=>{
    if (!datesAreValid) {
      setError('Check-out must be after check-in.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const { data } = await axios.post(
        `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/bookings`,
        { user_id, room_id, check_in: dates.in, check_out: dates.out }
      )
      window.location.href = `/customer/booking/${data.booking_id}`
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Failed to book the room.')
      if (requestError.response?.status === 409) await fetchRooms()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Date selector */}
      <div className="card p-5">
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          {['in','out'].map(t => (
            <div key={t}>
              <label className="label" htmlFor={`date-${t}`}>
                {t === 'in' ? 'Check-in' : 'Check-out'}
              </label>
              <div className="input-icon">
                <CalendarDays />
                <input
                  id={`date-${t}`}
                  type="date"
                  value={dates[t]}
                  min={t === 'in' ? today : addDays(dates.in, 1)}
                  onChange={e=>changeDate(t, e.target.value)}
                  className="input"
                />
              </div>
            </div>
          ))}

          <button
            onClick={fetchRooms}
            disabled={!datesAreValid || loading}
            className="btn btn-primary"
          >
            {loading ? <><Spinner /> Checking...</> : <><Search size={16} /> Check Availability</>}
          </button>
        </div>

        {error && <Alert tone="error" className="mt-4">{error}</Alert>}
      </div>

      {searched && rooms.length === 0 && !error && (
        <EmptyState icon={BedDouble} title="No rooms found" text="Try a different set of dates." />
      )}

      {/* Rooms */}
      <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {rooms.map(r=> {
          const open = openId===r.room_id
          return (
            <div key={r.room_id} className={`card overflow-hidden transition-shadow ${open ? 'ring-2 ring-brand-200' : 'card-hover'}`}>
              <button
                onClick={()=>setOpenId(open?null:r.room_id)}
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
              >
                <span className="flex items-center gap-3">
                  <span className="icon-tile h-10 w-10"><BedDouble size={18} /></span>
                  <span className="font-semibold text-slate-900">Room {r.room_number}</span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  <ChevronDown size={18} className={`text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                </span>
              </button>

              {open && (
                <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 px-5 py-4 animate-slide-down">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">Bed</div>
                      <div className="font-semibold capitalize text-slate-800">{r.bed_type}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Per night</div>
                      <div className="font-bold text-brand-700 tabular-nums">{formatMoney(r.price)}</div>
                    </div>
                  </div>

                  <button
                    disabled={r.status!=='available' || loading || !datesAreValid}
                    onClick={()=>book(r.room_id)}
                    className="btn btn-primary btn-block"
                  >
                    {loading && <Spinner />} Book
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
