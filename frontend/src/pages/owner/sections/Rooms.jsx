import { useEffect, useState } from 'react'
import axios from 'axios'
import { BedDouble, ChevronDown, Lock, Plus, Save, Search, X } from 'lucide-react'
import { Alert, EmptyState, SectionHeader, Spinner, StatusBadge, formatMoney } from '../../../ui/index.jsx'

const bedTypes = ['single', 'double', 'twin', 'queen', 'king']

export default function Rooms(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [rooms, setRooms] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState('range') // 'single' | 'range'
  const [form, setForm] = useState({ from:'', to:'', bed_type:'single', price:'', status:'available', room_number:'' })
  const [saveError, setSaveError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  // Period applied by the last "Check" click; null when viewing without a period
  const [period, setPeriod] = useState(null)

  const load = async (range = period)=>{
    const params = range ? { check_in: range.check_in, check_out: range.check_out } : undefined
    try {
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
    } finally {
      setLoaded(true)
    }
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
    setSavingId(r.room_id)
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
    } finally {
      setSavingId(null)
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
    <div className="space-y-6">
      <SectionHeader
        title="Rooms"
        description="Check availability for a period, edit room details or add new rooms."
        actions={
          <button
            className={`btn ${showForm ? 'btn-secondary' : 'btn-primary'}`}
            onClick={()=>setShowForm(!showForm)}
            disabled={adding}
          >
            {showForm ? <><X size={16} /> Close</> : <><Plus size={16} /> Add Rooms</>}
          </button>
        }
      />

      {/* Period filter */}
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-36 flex-1">
          <label className="label" htmlFor="owner-check-in">Check-in</label>
          <input id="owner-check-in" type="date" className="input" value={checkIn} onChange={e=>setCheckIn(e.target.value)} />
        </div>
        <div className="min-w-36 flex-1">
          <label className="label" htmlFor="owner-check-out">Check-out</label>
          <input id="owner-check-out" type="date" className="input" value={checkOut} min={checkIn || undefined} onChange={e=>setCheckOut(e.target.value)} />
        </div>
        <button className="btn btn-secondary" onClick={check}><Search size={16} /> Check</button>
      </div>

      {saveError && <Alert tone="error" onDismiss={()=>setSaveError('')}>{saveError}</Alert>}
      {saveMessage && <Alert tone="success" onDismiss={()=>setSaveMessage('')}>{saveMessage}</Alert>}

      {showForm && (
        <div className="card space-y-5 border-brand-200 p-5 ring-4 ring-brand-50 animate-slide-down">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-semibold">New rooms</h4>
            <div className="tabs" role="radiogroup">
              {[['single', 'One room'], ['range', 'More rooms']].map(([value, label]) => (
                <label
                  key={value}
                  className={`tab rounded-[0.625rem] px-3 py-1.5 text-[13px] ${formMode===value ? 'bg-white text-brand-700 shadow-sm' : ''}`}
                >
                  <input type="radio" name="mode" value={value} checked={formMode===value} onChange={()=>setFormMode(value)} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div key={formMode} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-fade-in">
            {formMode==='single' ? (
              <div>
                <label className="label">Room number</label>
                <input type="number" min="1" className="input" value={form.room_number} onChange={e=>setForm({...form, room_number:e.target.value})} />
              </div>
            ) : (
              <>
                <div>
                  <label className="label">Room number from</label>
                  <input type="number" min="1" className="input" value={form.from} onChange={e=>setForm({...form, from:e.target.value})} />
                </div>
                <div>
                  <label className="label">Room number to</label>
                  <input type="number" min="1" className="input" value={form.to} onChange={e=>setForm({...form, to:e.target.value})} />
                </div>
              </>
            )}
            <div>
              <label className="label">Bed Type</label>
              <select className="input" value={form.bed_type} onChange={e=>setForm({...form, bed_type:e.target.value})}>
                {bedTypes.map(b => <option key={b} value={b}>{b.charAt(0).toUpperCase() + b.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Price for 1 day</label>
              <input type="number" min="0" className="input" value={form.price} onChange={e=>setForm({...form, price:e.target.value})} />
            </div>
            <div>
              <label className="label">Availability</label>
              <select className="input" value={form.status} onChange={e=>setForm({...form, status:e.target.value})}>
                <option>available</option>
                <option>booked</option>
                <option>occupied</option>
                <option>cleaning</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button className="btn btn-primary" onClick={bulkAdd} disabled={adding}>
              {adding ? <Spinner /> : <Plus size={16} />} Create Rooms
            </button>
          </div>
        </div>
      )}

      {loaded && rooms.length === 0 && (
        <EmptyState icon={BedDouble} title="No rooms yet" text="Use “Add Rooms” to create your first rooms." />
      )}

      <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {rooms.map(r=> {
          const open = openId===r.room_id
          return (
            <div className={`card overflow-hidden ${open ? 'ring-2 ring-brand-200 sm:col-span-2 lg:col-span-3' : 'card-hover'}`} key={r.room_id}>
              <button
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
                onClick={()=>setOpenId(open?null:r.room_id)}
              >
                <span className="flex items-center gap-3">
                  <span className="icon-tile h-10 w-10"><BedDouble size={18} /></span>
                  <span>
                    <span className="block font-semibold text-slate-900">Room {r.room_number}</span>
                    <span className="block text-xs capitalize text-slate-500">{r.bed_type} · {formatMoney(r.price)}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {r.booking_locked && <Lock size={14} className="text-slate-400" />}
                  <StatusBadge status={r.booking_locked ? r.status : r.edit_status} />
                  <ChevronDown size={18} className={`text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {open && (
                <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 p-5 animate-slide-down">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="label">Room Number</label>
                      <input className="input" value={r.edit_room_number ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_room_number:e.target.value}:x))} />
                    </div>
                    <div>
                      <label className="label">Bed Type</label>
                      <input className="input" value={r.edit_bed_type ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_bed_type:e.target.value}:x))} />
                    </div>
                    <div>
                      <label className="label">Price</label>
                      <input className="input" value={r.edit_price ?? ''} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, edit_price:e.target.value}:x))} />
                    </div>
                  </div>
                  {r.pending_room_number !== null && r.pending_room_number !== undefined && (
                    <Alert tone="warning">Changes to room number, bed type and price are scheduled for when this room becomes available. Current details remain {r.room_number}, {r.bed_type}, Rs. {r.price}.</Alert>
                  )}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="label">Check-in</label>
                      <input type="date" disabled={r.booking_locked} className="input" value={roomDate(r, 'check_in')} onChange={e=>pickDate(r, 'edit_check_in', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Check-out</label>
                      <input type="date" disabled={r.booking_locked} className="input" value={roomDate(r, 'check_out')} min={r.booking_locked ? undefined : (r.edit_check_in || undefined)} onChange={e=>pickDate(r, 'edit_check_out', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Availability</label>
                      <select disabled={r.booking_locked} className="input" value={r.booking_locked ? (r.status || 'available') : r.edit_status} onChange={e=>pickStatus(r, e.target.value)}>
                        <option>available</option>
                        <option>pending</option>
                        <option>booked</option>
                        <option>occupied</option>
                        <option>cleaning</option>
                      </select>
                    </div>
                  </div>
                  {r.booking_locked && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock size={12} /> Booking dates and availability are locked until the room is available.
                    </p>
                  )}
                  {r.period_check_in && r.period_check_out && (
                    <div className="text-xs text-slate-600">
                      Selected period booking: {fmt(r.period_check_in)} to {fmt(r.period_check_out)}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button className="btn btn-primary" onClick={()=>save(r)} disabled={savingId !== null}>
                      {savingId === r.room_id ? <Spinner /> : <Save size={16} />} Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
