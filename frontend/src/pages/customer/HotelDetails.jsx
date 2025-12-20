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
    // If no hotel data provided via state, try to fetch basic details
    if(!hotelFromState && hotelId){
      (async()=>{
        try{
          const { data } = await axios.get('http://localhost:4000/api/customer/hotels')
          const found = data.find(h => String(h.hotel_id) === String(hotelId))
          if(found) setHotel(found)
        }catch(e){ /* ignore for now */ }
      })()
    }
  },[hotelId])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="font-medium">{hotel?.name || `Hotel #${hotelId}`}</div>
        <div className="flex gap-2">
          <button className={`rounded-md px-3 py-1.5 text-sm border ${tab==='foods' ? 'border-[var(--primary)] text-slate-900 bg-sky-50' : 'border-slate-300'}`} onClick={()=>setTab('foods')}>Foods</button>
          <button className={`rounded-md px-3 py-1.5 text-sm border ${tab==='rooms' ? 'border-[var(--primary)] text-slate-900 bg-sky-50' : 'border-slate-300'}`} onClick={()=>setTab('rooms')}>Rooms</button>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {tab==='foods' && <Foods hotel={{ hotel_id: hotel?.hotel_id }} />}
        {tab==='rooms' && <Rooms hotel={{ hotel_id: hotel?.hotel_id }} />}
      </div>
      <div className="pt-2">
        <Link to="/customer" className="text-sm text-sky-700 hover:underline">← Back to hotels</Link>
      </div>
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
      const { data } = await axios.get(`http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/foods`)
      setFoods(data)
    })()
  },[hotel])

  const order = async()=>{
    const items = cart.map(c=>({ food_id: c.food_id, quantity: c.qty }))
    const { data } = await axios.post(`http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/orders`, { user_id, items, pickup_method })
    setCart([])
    navigate(`/customer/order/${data.order_id}`)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {foods.map(f=> (
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1" key={f.food_id}>
            <div className="font-medium">{f.food_name}</div>
            <div className="text-sm text-slate-600">Rs. {f.price}</div>
            <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100" onClick={()=>setCart([...cart, { ...f, qty:1 }])}>Add to cart</button>
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-wrap items-center gap-3">
        <div>Cart items: {cart.length}</div>
        <select className="rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={pickup_method} onChange={e=>setPickup(e.target.value)}>
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>
        <button className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm text-white hover:opacity-90 disabled:opacity-50" onClick={order} disabled={!cart.length}>Place Order</button>
      </div>
    </div>
  )
}

function Rooms({ hotel }){
  const [rooms, setRooms] = useState([])
  const user_id = localStorage.getItem('user_id')
  const [dates, setDates] = useState({ in:'2025-12-07', out:'2025-12-08' })
  const [openId, setOpenId] = useState(null)
  const [checked, setChecked] = useState(false)

  const fetchRooms = async()=>{
    const params = new URLSearchParams({ check_in: dates.in, check_out: dates.out }).toString()
    const { data } = await axios.get(`http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/rooms?${params}`)
    setRooms(data)
    setChecked(true)
  }

  const book = async(room_id)=>{
    const { data } = await axios.post(`http://localhost:4000/api/customer/hotel/${hotel.hotel_id}/bookings`, { user_id, room_id, check_in: dates.in, check_out: dates.out })
    // redirect to booking details
    window.location.href = `/customer/booking/${data.booking_id}`
  }

  const formatStatus = (s) => {
    if(!s) return ''
    return s
      .toString()
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  }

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
        <div className="sm:col-span-2 flex justify-end">
          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100" onClick={fetchRooms}>Check</button>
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
                {r.status==='booked' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <div className="text-xs text-slate-500">Check-in</div>
                      <div>{r.period_check_in ? new Date(r.period_check_in).toLocaleDateString('en-CA') : ''}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Check-out</div>
                      <div>{r.period_check_out ? new Date(r.period_check_out).toLocaleDateString('en-CA') : ''}</div>
                    </div>
                  </div>
                )}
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
