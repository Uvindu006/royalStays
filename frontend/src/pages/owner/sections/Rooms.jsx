import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Rooms(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [rooms, setRooms] = useState([])
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState('range') // 'single' | 'range'
  const [form, setForm] = useState({ from:'', to:'', bed_type:'single', price:'', status:'available', room_number:'' })
  const [saveError, setSaveError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  // Period applied by the last "Check" click; null when viewing without a period
  const [period, setPeriod] = useState(null)

  const load = async (range = period)=>{
    const params = range ? { check_in: range.check_in, check_out: range.check_out } : undefined
    const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms`, { params })
    setRooms(data.map(r => {
      const free = r.status === 'available'
      return {
        ...r,
        edit_room_number: r.pending_room_number ?? r.room_number,
        edit_bed_type: r.pending_bed_type ?? r.bed_type,
        edit_price: r.pending_price ?? r.price,
        edit_status: r.status || 'available',
        edit_check_in: free ? (range?.check_in || '') : fmt(r.current_check_in),
        edit_check_out: free ? (range?.check_out || '') : fmt(r.current_check_out),
        availability_edited: false
      }
    }))
  }

  const updateRoom = (roomId, changes) => setRooms(rs => rs.map(x => x.room_id === roomId ? { ...x, ...changes } : x))

  // Picking both dates on an available room marks it booked by default
  const pickDate = (r, field, value) => {
    const next = { ...r, [field]: value }
    const changes = { [field]: value, availability_edited: true }
    if (next.edit_check_in && next.edit_check_out && next.edit_status === 'available') changes.edit_status = 'booked'
    updateRoom(r.room_id, changes)
  }

  const pickStatus = (r, value) => {
    if (value === 'available') {
      updateRoom(r.room_id, { edit_status: value, edit_check_in: '', edit_check_out: '', availability_edited: true })
      return
    }
    if (!r.edit_check_in || !r.edit_check_out) {
      alert('Please pick the check-in and check-out dates first.')
      return
    }
    updateRoom(r.room_id, { edit_status: value, availability_edited: true })
  }
  useEffect(()=>{ load() },[])

  const save = async(r)=>{
    const details = { bed_type: r.edit_bed_type, price: r.edit_price, room_number: r.edit_room_number }
    // Only send availability when the owner changed it, so a period view never overwrites the stored status
    const payload = (r.booking_locked || !r.availability_edited) ? details : {
      ...details,
      status: r.edit_status,
      current_check_in: r.edit_check_in || null,
      current_check_out: r.edit_check_out || null
    }
    if (payload.status && payload.status !== 'available') {
      if (!payload.current_check_in || !payload.current_check_out) {
        setSaveMessage('')
        setSaveError('Please pick the check-in and check-out dates first.')
        return
      }
      if (payload.current_check_out <= payload.current_check_in) {
        setSaveMessage('')
        setSaveError('Check-out date must be after the check-in date.')
        return
      }
    }
    try {
      setSaveError('')
      setSaveMessage('')
      const { data } = await axios.put(`http://localhost:4000/api/owner/rooms/${r.room_id}`, payload)
      setSaveMessage(data.pending_room_number != null ? 'Room changes saved. They will apply when this room is available.' : 'Room updated.')
      await load()
    } catch (error) {
      setSaveError(error.response?.data?.error || 'Failed to save room')
      setSaveMessage('')
      await load()
    }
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
    if (!val) return ''
    return new Date(val).toLocaleDateString('en-CA')
  }

  const check = async ()=>{
    if (!hotelId) return;
    const range = checkIn && checkOut && checkOut > checkIn ? { check_in: checkIn, check_out: checkOut } : null
    setPeriod(range)
    await load(range)
  }

  // Locked rooms show their booking dates (or the checked period when free for it); others show the editable dates
  const roomDate = (r, field) => {
    if (!r.booking_locked) return r[`edit_${field}`]
    if (r.status === 'available') return period ? period[field] : ''
    return fmt(r[`period_${field}`] || r[`booking_${field}`])
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Rooms</h3>
        <div className="flex items-center gap-2">
          <input type="date" className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" value={checkIn} onChange={e=>setCheckIn(e.target.value)} />
          <input type="date" className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" value={checkOut} min={checkIn || undefined} onChange={e=>setCheckOut(e.target.value)} />
          <button className="rounded-md px-3 py-1.5 text-sm border border-slate-300 hover:bg-slate-100" onClick={check}>Check</button>
          <button className="rounded-md px-3 py-1.5 text-sm border border-slate-300 hover:bg-slate-100 disabled:opacity-50" onClick={()=>setShowForm(!showForm)} disabled={adding}>{showForm?'Close':'Add Rooms'}</button>
        </div>
      </div>
      {saveError && <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{saveError}</p>}
      {saveMessage && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</p>}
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
              <span className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs uppercase tracking-wide">{r.booking_locked ? r.status : r.edit_status}</span>
            </button>
            {openId===r.room_id && (
              <div className="p-3 space-y-2 border-t border-slate-200">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label className="text-xs text-slate-600">Room Number</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.edit_room_number ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_room_number:e.target.value}:x))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Bed Type</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.edit_bed_type ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_bed_type:e.target.value}:x))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Price</label>
                    <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={r.edit_price ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_price:e.target.value}:x))} />
                  </div>
                </div>
                {r.pending_room_number !== null && r.pending_room_number !== undefined && (
                  <p className="text-xs text-amber-700">Changes to room number, bed type and price are scheduled for when this room becomes available. Current details remain {r.room_number}, {r.bed_type}, Rs. {r.price}.</p>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-600">Check-in</label>
                    <input type="date" disabled={r.booking_locked} className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)] disabled:bg-slate-100 disabled:text-slate-500" value={roomDate(r, 'check_in')} onChange={e=>pickDate(r, 'edit_check_in', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Check-out</label>
                    <input type="date" disabled={r.booking_locked} className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)] disabled:bg-slate-100 disabled:text-slate-500" value={roomDate(r, 'check_out')} min={r.booking_locked ? undefined : (r.edit_check_in || undefined)} onChange={e=>pickDate(r, 'edit_check_out', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-600">Availability</label>
                  <select disabled={r.booking_locked} className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)] disabled:bg-slate-100 disabled:text-slate-500" value={r.booking_locked ? (r.status || 'available') : r.edit_status} onChange={e=>pickStatus(r, e.target.value)}>
                    <option>available</option>
                    <option>pending</option>
                    <option>booked</option>
                    <option>occupied</option>
                    <option>cleaning</option>
                  </select>
                  {r.booking_locked && <p className="mt-1 text-xs text-slate-500">Booking dates and availability are locked until the room is available.</p>}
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
