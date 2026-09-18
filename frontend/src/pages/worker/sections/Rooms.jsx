import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Rooms() {
  const [rooms, setRooms] = useState([])
  const [hotelId, setHotelId] = useState(null)
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    (async () => {
      let hid = localStorage.getItem('hotel_id')
      if (!hid) {
        const uid = localStorage.getItem('user_id')
        if (uid) {
          const { data } = await axios.get(`http://localhost:4000/api/worker/my-hotel/${uid}`)
          if (data.hotel_id) {
            hid = String(data.hotel_id)
            localStorage.setItem('hotel_id', hid)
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

  const today = () => new Date().toLocaleDateString('en-CA')

  const saveStatus = async (r) => {
    const payload = { status: r.status }
    if (r.status === 'booked') {
      payload.current_check_in = r.current_check_in || today()
      payload.current_check_out = r.current_check_out || today()
    }
    const { data } = await axios.put(
      `http://localhost:4000/api/worker/rooms/${r.room_id}/status`,
      payload
    )
    setRooms(rooms.map(x => x.room_id === r.room_id ? { ...x, status: data.status } : x))
  }

  const fmt = (val) => {
    if (!val) return ''
    return new Date(val).toLocaleDateString('en-CA')
  }

  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')

  const check = async () => {
    if (!hotelId) return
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
                    value={r.status || 'available'}
                    disabled={r.status === 'pending' || r.status === 'booked'}
                    title={
                      r.status === 'pending'
                        ? 'Availability cannot be changed while booking is pending.'
                        : r.status === 'booked'
                        ? 'Availability cannot be changed while room is booked.'
                        : undefined
                    }
                    onChange={e =>
                      setRooms(rooms.map(x =>
                        x.room_id === r.room_id ? { ...x, status: e.target.value } : x
                      ))
                    }
                  >
                    <option>available</option>
                    <option>booked</option>
                    <option>pending</option>
                    <option>cleaning</option>
                  </select>
                </div>

                {r.period_check_in && r.period_check_out && (
                  <div className="text-xs text-gray-500">
                    Selected booking period: {fmt(r.period_check_in)} → {fmt(r.period_check_out)}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => saveStatus(r)}
                    disabled={r.status === 'pending' || r.status === 'booked'}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    Save
                  </button>

                  <button
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    onClick={async () => {
                      try {
                        const hid = localStorage.getItem('hotel_id')
                        if (!hid) { alert('No hotel selected for worker.'); return }
                        if (!checkIn || !checkOut) { alert('Select check-in and check-out dates at the top.'); return }
                        const payload = { room_id: r.room_id, check_in: checkIn, check_out: checkOut }
                        await axios.post(`http://localhost:4000/api/worker/hotel/${hid}/bookings`, payload)
                        const { data: roomsData } = await axios.get(
                          `http://localhost:4000/api/worker/hotel/${hid}/rooms`
                        )
                        setRooms(roomsData)
                      } catch {
                        alert('Failed to book room. Please check dates and availability.')
                      }
                    }}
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
