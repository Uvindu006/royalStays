import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { BedDouble, ChevronDown, Lock, Plus, Save, Search, X } from 'lucide-react'
import { EmptyState, Modal, SectionHeader, Spinner, StatusBadge, formatMoney, showAlert, toast } from '../../../ui/index.jsx'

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
      showAlert('Please pick the check-in and check-out dates first.', { tone: 'warning' })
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
        toast('Please pick the check-in and check-out dates first.', { tone: 'warning' })
        return
      }
      if (payload.current_check_out <= payload.current_check_in) {
        toast('Check-out date must be after the check-in date.', { tone: 'warning' })
        return
      }
    }
    setSavingId(r.room_id)
    try {
      const { data } = await axios.put(`http://localhost:4000/api/owner/rooms/${r.room_id}`, payload)
      warnedRooms.current.delete(r.room_id)
      toast(data.pending_room_number != null ? 'Room changes saved. They will apply when this room is available.' : 'Room updated.', { tone: 'success' })
      await load()
    } catch (error) {
      toast(error.response?.data?.error || 'Failed to save room', { tone: 'error' })
      await load()
    } finally {
      setSavingId(null)
    }
  }

  const bulkAdd = async(e)=>{
    e?.preventDefault()
    let from, to
    if(formMode==='single'){
      from = to = parseInt(form.room_number || '0', 10)
      if(!Number.isInteger(from) || from<=0){
        toast('Please enter a valid room number.', { tone: 'warning' })
        return
      }
    } else {
      from = parseInt(form.from || '0', 10)
      to = parseInt(form.to || '0', 10)
      if (!Number.isInteger(from) || !Number.isInteger(to) || from <= 0 || to < from) {
        toast('Please enter a valid room number range (from must be 1 or more, and not greater than to).', { tone: 'warning' })
        return
      }
    }
    setAdding(true)
    try{
      await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/rooms/bulk`, {
        from, to, bed_type: form.bed_type, price: Number(form.price || 0), status: form.status
      })
      toast(from === to ? `Added room ${from}.` : `Added rooms ${from}-${to}.`, { tone: 'success' })
      await load()
      setShowForm(false)
      setForm({ from:'', to:'', bed_type:'single', price:'', status:'available', room_number:'' })
    }catch(error){
      toast(error.response?.data?.error || 'Failed to add rooms', { tone: 'error' })
    }finally{
      setAdding(false)
    }
  }

  const closeForm = () => { if (!adding) setShowForm(false) }

  // Rooms whose "changes are scheduled" toast was already shown in this edit session
  const warnedRooms = useRef(new Set())

  const toggleRoom = (r, open) => {
    setOpenId(open ? null : r.room_id)
    warnedRooms.current.delete(r.room_id)
  }

  // Booked rooms keep their current details until free, so explain that when the owner starts editing them
  const editDetail = (r, field, value) => {
    updateRoom(r.room_id, { [field]: value })
    if (r.booking_locked && !warnedRooms.current.has(r.room_id)) {
      warnedRooms.current.add(r.room_id)
      toast(`Room ${r.room_number} is booked, so changes to room number, bed type and price will apply when it becomes available. Current details stay ${r.room_number}, ${r.bed_type}, Rs. ${r.price} until then.`, { tone: 'warning' })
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
          <button className="btn btn-primary" onClick={()=>setShowForm(true)}>
            <Plus size={16} /> Add Rooms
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

      <Modal open={showForm} onClose={closeForm} className="max-w-2xl text-left">
        <form onSubmit={bulkAdd} className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Add rooms</h3>
              <p className="text-sm text-slate-500">Create one room, or a range of rooms with the same details.</p>
            </div>
            <button type="button" className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600" onClick={closeForm} disabled={adding} aria-label="Close">
              <X size={18} />
            </button>
          </div>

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

          <div key={formMode} className="grid gap-4 sm:grid-cols-2 animate-fade-in">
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
                <option value="available">Available</option>
                <option value="booked">Booked</option>
                <option value="cleaning">Cleaning</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={adding}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={adding}>
              {adding ? <Spinner /> : <Plus size={16} />} {formMode === 'single' ? 'Create Room' : 'Create Rooms'}
            </button>
          </div>
        </form>
      </Modal>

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
                onClick={()=>toggleRoom(r, open)}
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
                      <input className="input" value={r.edit_room_number ?? ''} onChange={e=>editDetail(r, 'edit_room_number', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Bed Type</label>
                      <input className="input" value={r.edit_bed_type ?? ''} onChange={e=>editDetail(r, 'edit_bed_type', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Price</label>
                      <input className="input" value={r.edit_price ?? ''} onChange={e=>editDetail(r, 'edit_price', e.target.value)} />
                    </div>
                  </div>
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
                        <option value="available">Available</option>
                        <option value="pending">Pending</option>
                        <option value="booked">Booked</option>
                        {/* Kept only so rooms already saved as occupied still display correctly */}
                        {r.status === 'occupied' && <option value="occupied" disabled>Occupied</option>}
                        <option value="cleaning">Cleaning</option>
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
