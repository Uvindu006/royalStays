import { useEffect, useState } from 'react'
import { useLocation, useParams, Link, useNavigate } from 'react-router-dom'
import axios from 'axios'

export default function HotelDetails(){
  const { hotelId } = useParams()
  const location = useLocation()
  const hotelFromState = location.state?.hotel
  const [hotel, setHotel] = useState(hotelFromState || { hotel_id: Number(hotelId) })
  const [tab, setTab] = useState('foods')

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
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">
          {hotel?.name || `Hotel #${hotelId}`}
        </h1>

        <div className="flex rounded-lg bg-slate-100 p-1">
          {['foods','rooms'].map(t => (
            <button
              key={t}
              onClick={()=>setTab(t)}
              className={`px-4 py-1.5 text-sm rounded-md transition
                ${tab===t
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              {t === 'foods' ? 'Foods' : 'Rooms'}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        {tab==='foods' && <Foods hotel={{ hotel_id: hotel?.hotel_id }} />}
        {tab==='rooms' && <Rooms hotel={{ hotel_id: hotel?.hotel_id }} />}
      </div>

      <Link
        to="/customer"
        aria-label="Back to hotels"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white/70 backdrop-blur px-3 py-2 text-sm font-medium text-indigo-700 shadow-sm hover:bg-indigo-50 hover:border-indigo-300 transition"
      >
        <span>←</span>
        <span>Back to hotels</span>
      </Link>
    </div>
  )
}

function Foods({ hotel }){
  const [foods, setFoods] = useState([])
  const [cart, setCart] = useState([])
  const [pickup_method, setPickup] = useState('pickup')
  const user_id = localStorage.getItem('user_id')
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      const { data } = await axios.get(
        `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/foods`
      )
      setFoods(data)
    })()
  },[hotel])

  const order = async()=>{
    const items = cart.map(c=>({ food_id: c.food_id, quantity: c.qty }))
    const { data } = await axios.post(
      `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/orders`,
      { user_id, items, pickup_method }
    )
    setCart([])
    navigate(`/customer/order/${data.order_id}`)
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {foods.map(f=> (
          <div
            key={f.food_id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md transition"
          >
            <div className="font-medium text-slate-800">{f.food_name}</div>
            <div className="text-sm text-slate-500 mb-3">Rs. {f.price}</div>
            <button
              onClick={()=>setCart([...cart, { ...f, qty:1 }])}
              className="w-full rounded-md bg-indigo-600 text-white px-3 py-2 text-sm hover:bg-indigo-700"
            >
              Add to cart
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="text-sm text-slate-700">
          Cart items: <span className="font-medium">{cart.length}</span>
        </div>

        <select
          value={pickup_method}
          onChange={e=>setPickup(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500"
        >
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>

        <button
          onClick={order}
          disabled={!cart.length}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Place Order
        </button>
      </div>
    </div>
  )
}

function Rooms({ hotel }){
  const [rooms, setRooms] = useState([])
  const user_id = localStorage.getItem('user_id')
  const [dates, setDates] = useState(() => {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    return { in: today, out: today }
  })
  const [openId, setOpenId] = useState(null)

  const fetchRooms = async()=>{
    const params = new URLSearchParams({
      check_in: dates.in,
      check_out: dates.out
    }).toString()

    const { data } = await axios.get(
      `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/rooms?${params}`
    )
    setRooms(data)
  }

  const book = async(room_id)=>{
    const { data } = await axios.post(
      `http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/bookings`,
      { user_id, room_id, check_in: dates.in, check_out: dates.out }
    )
    window.location.href = `/customer/booking/${data.booking_id}`
  }

  const formatStatus = s =>
    s?.toLowerCase().replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())

  return (
    <div className="space-y-5">
      {/* Date selector */}
      <div className="grid sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        {['in','out'].map(t => (
          <div key={t}>
            <label className="text-sm text-slate-600">
              {t === 'in' ? 'Check-in' : 'Check-out'}
            </label>
            <input
              type="date"
              value={dates[t]}
              onChange={e=>setDates({...dates,[t]:e.target.value})}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
            />
          </div>
        ))}

        <div className="sm:col-span-2 text-right">
          <button
            onClick={fetchRooms}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-100"
          >
            Check Availability
          </button>
        </div>
      </div>

      {/* Rooms */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map(r=> (
          <div key={r.room_id} className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <button
              onClick={()=>setOpenId(openId===r.room_id?null:r.room_id)}
              className="w-full flex justify-between items-center px-4 py-3 text-sm hover:bg-slate-50"
            >
              <span className="font-medium">Room {r.room_number}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs
                ${r.status==='available'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
                }`}
              >
                {formatStatus(r.status)}
              </span>
            </button>

            {openId===r.room_id && (
              <div className="border-t border-slate-200 p-4 text-sm space-y-2">
                <div>Bed: {r.bed_type}</div>
                <div className="text-slate-600">Rs. {r.price}</div>

                <div className="text-right">
                  <button
                    disabled={r.status!=='available'}
                    onClick={()=>book(r.room_id)}
                    className="rounded-md bg-indigo-600 px-4 py-1.5 text-white text-sm hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Book
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
