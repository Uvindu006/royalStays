import { useEffect, useState } from 'react'
import axios from 'axios'
import { BedDouble, CalendarCheck, ChevronDown, Save, Search } from 'lucide-react'
import { Alert, EmptyState, SectionHeader, Spinner, StatusBadge, formatMoney, showAlert } from '../../../ui/index.jsx'

export default function Rooms() {
  const [rooms, setRooms] = useState([])
  const [hotelId, setHotelId] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    (async () => {
      try {
        let hid = sessionStorage.getItem('hotel_id')
        if (!hid) {
          const uid = sessionStorage.getItem('user_id')
          if (uid) {
            const { data } = await axios.get(`http://localhost:4000/api/worker/my-hotel/${uid}`)
            if (data.hotel_id) {
              hid = String(data.hotel_id)
              sessionStorage.setItem('hotel_id', hid)
            }
          }
        }
        if (hid) {
          setHotelId(hid)
          const { data: roomsData } = await axios.get(
            `http://localhost:4000/api/worker/hotel/${hid}/rooms`
          )
          setRooms(roomsData)
        }
      } finally {
        setLoaded(true)
      }
    })()
  }, [])

  // Unsaved availability selections, keyed by room_id. The room's real status only changes after Save.
  const [drafts, setDrafts] = useState({})
  const [savingRoomId, setSavingRoomId] = useState(null)

  const hasDates = () => checkIn && checkOut

  const saveStatus = async (r) => {
    const status = drafts[r.room_id]
    if (!status || status === r.status) return
    const payload = { status }
    // Any status other than 'available' needs a period picked at the top
    if (status !== 'available') {
      if (!hasDates()) {
        showAlert('Select check-in and check-out dates at the top.', { tone: 'warning' })
        return
      }
      if (checkOut <= checkIn) {
        showAlert('Check-out date must be after check-in date.', { tone: 'warning' })
        return
      }
      payload.current_check_in = checkIn
      payload.current_check_out = checkOut
    }
    setSavingRoomId(r.room_id)
    try {
      const { data } = await axios.put(
        `http://localhost:4000/api/worker/rooms/${r.room_id}/status`,
        payload
      )
      setRooms(rooms => rooms.map(x => x.room_id === r.room_id ? {
        ...x,
        status: data.status,
        current_check_in: data.current_check_in,
        current_check_out: data.current_check_out,
      } : x))
      setDrafts(({ [r.room_id]: _, ...rest }) => rest)
    } catch (error) {
      showAlert(error.response?.data?.error || 'Failed to update availability.', { tone: 'error' })
    } finally {
      setSavingRoomId(null)
    }
  }

  const fmt = (val) => {
    if (!val) return ''
    return new Date(val).toLocaleDateString('en-CA')
  }

  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [bookingRoomId, setBookingRoomId] = useState(null)

  const check = async () => {
    if (!hotelId) return
    setDrafts({})
    setChecking(true)
    try {
      if (checkIn && checkOut) {
        const { data } = await axios.get(
          `http://localhost:4000/api/worker/hotel/${hotelId}/rooms`,
          { params: { check_in: checkIn, check_out: checkOut } }
        )
        setRooms(data)
      } else {
        const { data: roomsData } = await axios.get(
          `http://localhost:4000/api/worker/hotel/${hotelId}/rooms`
        )
        setRooms(roomsData)
      }
    } finally {
      setChecking(false)
    }
  }

  const bookRoom = async (room) => {
    if (!hotelId || bookingRoomId !== null) return
    if (room.status !== 'pending' && (!checkIn || !checkOut)) {
      showAlert('Select check-in and check-out dates at the top.', { tone: 'warning' })
      return
    }

    setBookingRoomId(room.room_id)
    try {
      if (room.status === 'pending') {
        await axios.put(`http://localhost:4000/api/worker/bookings/${room.pending_booking_id}/accept`)
      } else {
        await axios.post(`http://localhost:4000/api/worker/hotel/${hotelId}/bookings`, {
          room_id: room.room_id,
          check_in: checkIn,
          check_out: checkOut,
        })
      }
      const { data } = await axios.get(`http://localhost:4000/api/worker/hotel/${hotelId}/rooms`)
      setRooms(data)
    } catch (error) {
      showAlert(error.response?.data?.error || 'Failed to book room. Please check dates and availability.', { tone: 'error' })
    } finally {
      setBookingRoomId(null)
    }
  }

  return (
    <div className="space-y-6">

      {/* Header & Filters */}
      <SectionHeader title="Rooms" description="Manage room availability & bookings" />

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-36 flex-1">
          <label className="label" htmlFor="worker-check-in">Check-in</label>
          <input id="worker-check-in" type="date" className="input" value={checkIn} onChange={e => setCheckIn(e.target.value)} />
        </div>
        <div className="min-w-36 flex-1">
          <label className="label" htmlFor="worker-check-out">Check-out</label>
          <input id="worker-check-out" type="date" className="input" value={checkOut} onChange={e => setCheckOut(e.target.value)} />
        </div>
        <button onClick={check} disabled={checking} className="btn btn-primary">
          {checking ? <Spinner /> : <Search size={16} />} Check
        </button>
      </div>

      {/* No Hotel */}
      {loaded && !hotelId && (
        <Alert tone="warning">No assigned hotel found for this worker.</Alert>
      )}

      {loaded && hotelId && rooms.length === 0 && (
        <EmptyState icon={BedDouble} title="No rooms found" />
      )}

      {/* Rooms Grid */}
      <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {rooms.map(r => {
          const open = openId === r.room_id
          return (
            <div
              key={r.room_id}
              className={`card overflow-hidden ${open ? 'ring-2 ring-brand-200' : 'card-hover'}`}
            >

              {/* Card Header */}
              <button
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
                onClick={() => setOpenId(open ? null : r.room_id)}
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

              {/* Expandable Content */}
              {open && (
                <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 p-5 animate-slide-down">

                  <div className="grid grid-cols-3 gap-3">
                    <Info label="Room Number" value={r.room_number} />
                    <Info label="Bed Type" value={r.bed_type} />
                    <Info label="Price" value={r.price ? formatMoney(r.price) : ''} />
                  </div>

                  <div>
                    <label className="label">
                      Availability
                    </label>
                    <select
                      className="input"
                      value={drafts[r.room_id] ?? (r.status || 'available')}
                      disabled={r.status === 'pending' || r.status === 'booked'}
                      title={
                        r.status === 'pending'
                          ? 'Availability cannot be changed while booking is pending.'
                          : r.status === 'booked'
                          ? 'Availability cannot be changed while room is booked.'
                          : undefined
                      }
                      onChange={e =>
                        setDrafts(d => ({ ...d, [r.room_id]: e.target.value }))
                      }
                    >
                      <option value="available">Available</option>
                      {/* Booked/pending come only from real bookings (Book button or customers); shown so those rooms display correctly */}
                      {r.status === 'booked' && <option value="booked" disabled>Booked</option>}
                      <option value="pending" disabled>Pending</option>
                      <option value="cleaning" disabled={!hasDates()}>Cleaning</option>
                    </select>
                    {!hasDates() && r.status !== 'pending' && r.status !== 'booked' && (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Select check-in and check-out dates at the top to set a status other than available.
                      </p>
                    )}
                  </div>

                  {r.status === 'pending' && r.pending_booking_id && (
                    <Alert tone="warning">
                      <div className="font-semibold">Pending booking #{r.pending_booking_id}</div>
                      <div>Check-in: {fmt(r.pending_check_in)}</div>
                      <div>Check-out: {fmt(r.pending_check_out)}</div>
                    </Alert>
                  )}

                  {r.status === 'booked' && (r.period_check_in || r.current_check_in) && (
                    <Alert tone="info">
                      Booked from {fmt(r.period_check_in || r.current_check_in)} to {fmt(r.period_check_out || r.current_check_out)}
                    </Alert>
                  )}

                  {r.status !== 'pending' && r.status !== 'booked' && r.period_check_in && r.period_check_out && (
                    <div className="text-xs text-slate-500">
                      Selected booking period: {fmt(r.period_check_in)} → {fmt(r.period_check_out)}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => saveStatus(r)}
                      disabled={
                        r.status === 'pending' || r.status === 'booked' ||
                        savingRoomId !== null ||
                        !drafts[r.room_id] || drafts[r.room_id] === r.status
                      }
                      className="btn btn-secondary"
                    >
                      {savingRoomId === r.room_id ? <Spinner /> : <Save size={16} />} Save
                    </button>

                    <button
                      className="btn btn-primary"
                      disabled={
                        bookingRoomId !== null ||
                        r.status === 'booked' ||
                        (r.status === 'pending' && !r.pending_booking_id)
                      }
                      title={r.status === 'booked' ? 'This room is already booked.' : undefined}
                      onClick={() => bookRoom(r)}
                    >
                      {bookingRoomId === r.room_id ? <Spinner /> : <CalendarCheck size={16} />} Book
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

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className="truncate text-sm font-semibold capitalize text-slate-900">{value || '—'}</div>
    </div>
  )
}
