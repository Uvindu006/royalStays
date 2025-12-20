import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Rooms(){
  const [rooms, setRooms] = useState([])
  const [hotelId, setHotelId] = useState(null)
  const [openId, setOpenId] = useState(null)

  useEffect(()=>{
    (async()=>{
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
        const { data: roomsData } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/rooms`)
        setRooms(roomsData)
      }
    })()
  },[])

  const today = () => new Date().toLocaleDateString('en-CA');
  const saveStatus = async(r)=>{
    const payload = { status: r.status };
    if (r.status === 'booked') {
      payload.current_check_in = r.current_check_in || today();
      payload.current_check_out = r.current_check_out || today();
    }
    const { data } = await axios.put(`http://localhost:4000/api/worker/rooms/${r.room_id}/status`, payload)
    setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, status: data.status}:x))
  }

  const fmt = (val)=>{
    if (!val) return '';
    const d = new Date(val);
    return d.toLocaleDateString('en-CA'); // YYYY-MM-DD timezone-safe
  }

  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const check = async ()=>{
    if (!hotelId) return;
    if (checkIn && checkOut) {
      const { data } = await axios.get(`http://localhost:4000/api/worker/hotel/${hotelId}/rooms`, { params: { check_in: checkIn, check_out: checkOut } })
      setRooms(data)
    } else {
      const { data: roomsData } = await axios.get(`http://localhost:4000/api/worker/hotel/${hotelId}/rooms`)
      setRooms(roomsData)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Rooms</h3>
        <div className="flex items-center gap-2">
          <input type="date" className="rounded-md border border-[var(--border)] px-2 py-1.5 text-sm" value={checkIn} onChange={e=>setCheckIn(e.target.value)} />
          <input type="date" className="rounded-md border border-[var(--border)] px-2 py-1.5 text-sm" value={checkOut} onChange={e=>setCheckOut(e.target.value)} />
          <button className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm" onClick={check}>Check</button>
        </div>
      </div>
      {!hotelId && <div className="rounded-md border border-[var(--border)] bg-[#0e1426] px-3 py-2 text-sm">No assigned hotel found for this worker.</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map(r=> (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--card)]" key={r.room_id}>
            <button className="w-full flex items-center justify-between px-3 py-2 text-sm" onClick={()=>setOpenId(openId===r.room_id?null:r.room_id)}>
              <span className="font-medium">Room {r.room_number}</span>
              <span className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 text-xs uppercase tracking-wide">{r.status}</span>
            </button>
            {openId===r.room_id && (
              <div className="p-3 border-t border-[var(--border)] space-y-2">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label className="text-xs opacity-70">Room Number</label>
                    <input className="w-full rounded-md bg-transparent border border-[var(--border)] px-3 py-2 text-sm" value={r.room_number || ''} disabled />
                  </div>
                  <div>
                    <label className="text-xs opacity-70">Bed Type</label>
                    <input className="w-full rounded-md bg-transparent border border-[var(--border)] px-3 py-2 text-sm" value={r.bed_type || ''} disabled />
                  </div>
                  <div>
                    <label className="text-xs opacity-70">Price</label>
                    <input className="w-full rounded-md bg-transparent border border-[var(--border)] px-3 py-2 text-sm" value={r.price || ''} disabled />
                  </div>
                </div>
                {/* Removed per-room date inputs to avoid confusion. Use top selectors. */}
                <div>
                  <label className="text-xs opacity-70">Availability</label>
                  <select className="w-full rounded-md bg-transparent border border-[var(--border)] px-3 py-2 text-sm" value={r.status || 'available'} onChange={e=>setRooms(rooms.map(x=>x.room_id===r.room_id?{...x, status:e.target.value}:x))} disabled={r.status==='pending'} title={r.status==='pending'?"Availability cannot be changed while booking is pending.":undefined}>
                    <option>available</option>
                    <option>booked</option>
                    <option>pending</option>
                    <option>cleaning</option>
                  </select>
                </div>
                {r.period_check_in && r.period_check_out && (
                  <div className="text-xs opacity-70">
                    Selected period booking: {fmt(r.period_check_in)} to {fmt(r.period_check_out)}
                  </div>
                )}
                <div className="flex justify-end">
                  <button className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm" onClick={()=>saveStatus(r)} disabled={r.status==='pending'} title={r.status==='pending'?"Availability cannot be changed while booking is pending.":undefined}>Save Availability</button>
                  <button className="rounded-md bg-[var(--primary)] px-3 py-1.5 text-sm text-white ml-2" onClick={async()=>{
                    try{
                      const hid = localStorage.getItem('hotel_id')
                      if (!hid) { alert('No hotel selected for worker.'); return; }
                      if (!checkIn || !checkOut) { alert('Select check-in and check-out dates at the top.'); return; }
                      const payload = { room_id: r.room_id, check_in: checkIn, check_out: checkOut }
                      await axios.post(`http://localhost:4000/api/worker/hotel/${hid}/bookings`, payload)
                      const { data: roomsData } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/rooms`)
                      setRooms(roomsData)
                    } catch (e) {
                      alert('Failed to book room. Please check dates and availability.')
                    }
                  }}>Book</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
