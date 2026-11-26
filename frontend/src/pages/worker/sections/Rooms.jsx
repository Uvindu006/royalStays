import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Rooms() {
  const [rooms, setRooms] = useState([])
  const [hotelId, setHotelId] = useState(null)
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    (async () => {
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
        alert('Select check-in and check-out dates at the top.')
        return
      }
      if (checkOut <= checkIn) {
        alert('Check-out date must be after check-in date.')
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
      alert(error.response?.data?.error || 'Failed to update availability.')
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
  }

  const bookRoom = async (room) => {
    if (!hotelId || bookingRoomId !== null) return
    if (room.status !== 'pending' && (!checkIn || !checkOut)) {
      alert('Select check-in and check-out dates at the top.')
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
      alert(error.response?.data?.error || 'Failed to book room. Please check dates and availability.')
    } finally {
      setBookingRoomId(null)
    }
  }

  return (
    <div className="space-y-6">

      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold text-gray-900">Rooms</h3>
          <p className="text-sm text-gray-500">Manage room availability & bookings</p>
        </div>

        <div className="flex items-center gap-2 bg-white rounded-xl border border-slate-200 px-3 py-2 shadow-sm">
          <input
            type="date"
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            value={checkIn}
            onChange={e => setCheckIn(e.target.value)}
          />
          <input
            type="date"
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            value={checkOut}
            onChange={e => setCheckOut(e.target.value)}
          />
          <button
            onClick={check}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition"
          >
            Check
          </button>
        </div>
      </div>

      {/* No Hotel */}
      {!hotelId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No assigned hotel found for this worker.
        </div>
      )}

      {/* Rooms Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map(r => (
          <div
            key={r.room_id}
            className="rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition"
          >

            {/* Card Header */}
            <button
              className="w-full flex items-center justify-between px-5 py-4 text-left"
              onClick={() => setOpenId(openId === r.room_id ? null : r.room_id)}
            >
              <span className="font-medium text-gray-900">
                Room {r.room_number}
              </span>

              <span className={`
                rounded-full px-3 py-1 text-xs font-semibold uppercase
                ${
                  r.status === 'available' ? 'bg-green-100 text-green-700' :
                  r.status === 'booked' ? 'bg-blue-100 text-blue-700' :
                  r.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-slate-100 text-slate-700'
                }
              `}>
                {r.status}
              </span>
            </button>

            {/* Expandable Content */}
            {openId === r.room_id && (
              <div className="border-t border-slate-200 p-5 space-y-4">

                <div className="grid gap-3 sm:grid-cols-3">
                  <Info label="Room Number" value={r.room_number} />
                  <Info label="Bed Type" value={r.bed_type} />
                  <Info label="Price" value={r.price} />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Availability
                  </label>
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                    <option>available</option>
                    {/* Booked/pending come only from real bookings (Book button or customers); shown so those rooms display correctly */}
                    {r.status === 'booked' && <option disabled>booked</option>}
                    <option disabled>pending</option>
                    <option disabled={!hasDates()}>cleaning</option>
                  </select>
                  {!hasDates() && r.status !== 'pending' && r.status !== 'booked' && (
                    <p className="mt-1 text-xs text-gray-500">
                      Select check-in and check-out dates at the top to set a status other than available.
                    </p>
                  )}
                </div>

                {r.status === 'pending' && r.pending_booking_id && (
                  <div className="text-sm text-gray-700">
                    <div>Pending booking #{r.pending_booking_id}</div>
                    <div>Check-in: {fmt(r.pending_check_in)}</div>
                    <div>Check-out: {fmt(r.pending_check_out)}</div>
                  </div>
                )}

                {r.status === 'booked' && (r.period_check_in || r.current_check_in) && (
                  <div className="text-sm text-gray-700">
                    Booked from {fmt(r.period_check_in || r.current_check_in)} to {fmt(r.period_check_out || r.current_check_out)}
                  </div>
                )}

                {r.status !== 'pending' && r.status !== 'booked' && r.period_check_in && r.period_check_out && (
                  <div className="text-xs text-gray-500">
                    Selected booking period: {fmt(r.period_check_in)} → {fmt(r.period_check_out)}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => saveStatus(r)}
                    disabled={
                      r.status === 'pending' || r.status === 'booked' ||
                      savingRoomId !== null ||
                      !drafts[r.room_id] || drafts[r.room_id] === r.status
                    }
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    Save
                  </button>

                  <button
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
                    disabled={
                      bookingRoomId !== null ||
                      r.status === 'booked' ||
                      (r.status === 'pending' && !r.pending_booking_id)
                    }
                    title={r.status === 'booked' ? 'This room is already booked.' : undefined}
                    onClick={() => bookRoom(r)}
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

function Info({ label, value }) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500">{label}</label>
      <input
        disabled
        value={value || ''}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
      />
    </div>
  )
}
