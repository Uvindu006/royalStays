import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import axios from 'axios'

export default function BookingDetails(){
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(()=>{
    (async()=>{
      try{
        const { data } = await axios.get(`http://localhost:4000/api/customer/users/${sessionStorage.getItem('user_id')}/bookings`)
        const b = data.find(x=> String(x.booking_id) === String(bookingId))
        setBooking(b || null)
      } finally { setLoading(false) }
    })()
  },[bookingId])

  if (loading) return <div>Loading...</div>
  if (!booking) return <div className="rounded-md border border-slate-200 bg-white p-3">Booking not found.</div>

  const nights = (()=>{
    const ci = new Date(booking.check_in)
    const co = new Date(booking.check_out)
    const days = Math.max(1, Math.ceil((co - ci) / (24*3600*1000)))
    return days
  })()

  const total = Number(booking.total_amount)

  const roomsPage = `/customer/hotel/${booking.hotel_id}`

  const cancel = async()=>{
    if (!window.confirm(`Cancel booking #${booking.booking_id}?`)) return
    try {
      await axios.put(`http://localhost:4000/api/customer/bookings/${booking.booking_id}/cancel`)
      navigate(roomsPage, { state: { tab: 'rooms', message: 'Booking cancelled.' } })
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to cancel booking.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Booking #{booking.booking_id}</h3>
        <span className="text-xs uppercase border border-slate-300 rounded px-2 py-1">{booking.status}</span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
        <div className="text-sm">Room: {booking.room_number}</div>
        <div className="text-sm">Bed type: {booking.bed_type}</div>
        <div className="text-sm">Check-in: {new Date(booking.check_in).toLocaleDateString('en-CA')}</div>
        <div className="text-sm">Check-out: {new Date(booking.check_out).toLocaleDateString('en-CA')}</div>
        <div className="text-sm">Nights: {nights}</div>
        <div className="text-sm">Price per night: Rs. {booking.price}</div>
        <div className="text-sm font-medium">Total: Rs. {total}</div>
        <div className="flex justify-end pt-2 gap-2">
          {booking.status==='pending' && (
            <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100" onClick={cancel}>Cancel</button>
          )}
          <Link
            to={roomsPage}
            state={{ tab: 'rooms' }}
            aria-label="Back to rooms"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white/70 backdrop-blur px-3 py-1.5 text-sm font-medium text-indigo-700 shadow-sm hover:bg-indigo-50 hover:border-indigo-300 transition"
          >
            <span>←</span>
            <span>Back to rooms</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
