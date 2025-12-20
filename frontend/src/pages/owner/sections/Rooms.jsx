import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Rooms(){
  const hotelId = localStorage.getItem('hotel_id')
  const [rooms, setRooms] = useState([])
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState('range') // 'single' | 'range'
  const [form, setForm] = useState({ from:'', to:'', bed_type:'single', price:'', status:'available', room_number:'' })

  const load = async ()=>{
    const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms`)
    setRooms(data)
  }
  useEffect(()=>{ load() },[])

  const save = async(r)=>{
    await axios.put(`http://localhost:4000/api/owner/rooms/${r.room_id}`, { bed_type: r.bed_type, price: r.price, status: r.status, room_number: r.room_number, current_check_in: r.current_check_in || null, current_check_out: r.current_check_out || null })
    load()
  }

  const bulkAdd = async()=>{
    setAdding(true)
    try{
      if(formMode==='single'){
        const num = parseInt(form.room_number || '0', 10)
        if(!Number.isInteger(num) || num<=0) return
        await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms/bulk`, {
          from: num, to: num, bed_type: form.bed_type, price: Number(form.price || 0), status: form.status
        })
        alert(`Added room ${num}.`)
      } else {
        const from = parseInt(form.from || '0', 10)
        const to = parseInt(form.to || '0', 10)
        if (!Number.isInteger(from) || !Number.isInteger(to) || from <= 0 || to < from) return
        await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms/bulk`, {
          from, to, bed_type: form.bed_type, price: Number(form.price || 0), status: form.status
        })
        alert(`Added rooms ${from}-${to}.`)
      }
      await load()
      setShowForm(false)
      setForm({ from:'', to:'', bed_type:'single', price:'', status:'available', room_number:'' })
    }finally{
      setAdding(false)
    }
  }

  const fmt = (val) => {
  if (!val) return "";
  const d = new Date(val);
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD (timezone-safe)
};

  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const check = async ()=>{
    if (!hotelId) return;
    if (checkIn && checkOut) {
      const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms`, { params: { check_in: checkIn, check_out: checkOut } })
      setRooms(data)
    } else {
      await load()
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Rooms</h3>
        <div className="flex items-center gap-2">
          <input type="date" className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" value={checkIn} onChange={e=>setCheckIn(e.target.value)} />
          <input type="date" className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" value={checkOut} onChange={e=>setCheckOut(e.target.value)} />
          <button className="rounded-md px-3 py-1.5 text-sm border border-slate-300 hover:bg-slate-100" onClick={check}>Check</button>
          <button className="rounded-md px-3 py-1.5 text-sm border border-slate-300 hover:bg-slate-100 disabled:opacity-50" onClick={()=>setShowForm(!showForm)} disabled={adding}>{showForm?'Close':'Add Rooms'}</button>
        </div>
      </div>
      {showForm && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="mode" value="single" checked={formMode==='single'} onChange={()=>setFormMode('single')} /> One room
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="mode" value="range" checked={formMode==='range'} onChange={()=>setFormMode('range')} /> More rooms
            </label>
          </div>
          {formMode==='single' ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="text-xs text-slate-600">Room number</label>
                <input type="number" min="1" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.room_number} onChange={e=>setForm({...form, room_number:e.target.value})} />
              </div>
              <div>
                <label className="text-xs text-slate-600">Bed Type</label>
                <select className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.bed_type} onChange={e=>setForm({...form, bed_type:e.target.value})}>
                  <option value="single">Single</option>
                  <option value="double">Double</option>
                  <option value="twin">Twin</option>
                  <option value="queen">Queen</option>
                  <option value="king">King</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-600">Price for 1 day</label>
                <input type="number" min="0" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.price} onChange={e=>setForm({...form, price:e.target.value})} />
              </div>
              <div>
                <label className="text-xs text-slate-600">Availability</label>
                <select className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.status} onChange={e=>setForm({...form, status:e.target.value})}>
                  <option>available</option>
                  <option>booked</option>
                  <option>occupied</option>
                  <option>cleaning</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs text-slate-600">Room number from</label>
              <input type="number" min="1" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.from} onChange={e=>setForm({...form, from:e.target.value})} />
            </div>
            <div>
              <label className="text-xs text-slate-600">Room number to</label>
              <input type="number" min="1" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.to} onChange={e=>setForm({...form, to:e.target.value})} />
            </div>
            <div>
              <label className="text-xs text-slate-600">Bed Type</label>
              <select className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.bed_type} onChange={e=>setForm({...form, bed_type:e.target.value})}>
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="twin">Twin</option>
                <option value="queen">Queen</option>
                <option value="king">King</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-600">Price for 1 day</label>
              <input type="number" min="0" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.price} onChange={e=>setForm({...form, price:e.target.value})} />
            </div>
            <div>
              <label className="text-xs text-slate-600">Availability</label>
              <select className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={form.status} onChange={e=>setForm({...form, status:e.target.value})}>
                <option>available</option>
                <option>booked</option>
                <option>occupied</option>
                <option>cleaning</option>
              </select>
            </div>
            </div>
          )}
          <div className="flex justify-end">
            <button className="rounded-md bg-[var(--primary)] px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:opacity-50" onClick={bulkAdd} disabled={adding}>Create Rooms</button>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map(r=> (
          <div className="rounded-lg border border-slate-200 bg-white" key={r.room_id}>
            <button className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50" onClick={()=>setOpenId(openId===r.room_id?null:r.room_id)}>
              <span>Room {r.room_number}</span>
              <span className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs uppercase tracking-wide">{r.status}</span>
            </button>
            {openId===r.room_id && (
              <div className="p-3 space-y-2 border-t border-slate-200">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label className="text-xs text-slate-600">Room Number</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.room_number || ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, room_number:e.target.value}:x))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Bed Type</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.bed_type || ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, bed_type:e.target.value}:x))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Price</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.price || ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, price:e.target.value}:x))} />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-600">Check-in</label>
                    <input type="date" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={(r.status==='available') ? '' : (r.period_check_in ? fmt(r.period_check_in) : fmt(r.current_check_in))} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, current_check_in:e.target.value}:x))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Check-out</label>
                    <input type="date" className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={(r.status==='available') ? '' : (r.period_check_out ? fmt(r.period_check_out) : fmt(r.current_check_out))} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, current_check_out:e.target.value}:x))} />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-600">Availability</label>
                  <select className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.status || 'available'} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, status:e.target.value}:x))}>
                    <option>available</option>
                    <option>booked</option>
                    <option>occupied</option>
                    <option>cleaning</option>
                  </select>
                </div>
                {r.period_check_in && r.period_check_out && (
                  <div className="text-xs text-slate-600">
                    Selected period booking: {fmt(r.period_check_in)} to {fmt(r.period_check_out)}
                  </div>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button className="rounded-md bg-[var(--primary)] px-3 py-1.5 text-sm text-white hover:opacity-90" onClick={()=>save(r)}>Save</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
