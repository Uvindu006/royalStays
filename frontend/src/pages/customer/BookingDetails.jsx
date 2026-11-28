import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, Moon } from 'lucide-react'
import { EmptyState, PageLoader, StatusBadge, formatMoney, showAlert, showConfirm } from '../../ui/index.jsx'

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

  if (loading) return <PageLoader label="Loading booking…" />
  if (!booking) return (
    <div className="mx-auto max-w-lg">
      <EmptyState icon={BedDouble} title="Booking not found." />
    </div>
  )

  const nights = (()=>{
    const ci = new Date(booking.check_in)
    const co = new Date(booking.check_out)
    const days = Math.max(1, Math.ceil((co - ci) / (24*3600*1000)))
    return days
  })()

  const total = Number(booking.total_amount)

  const roomsPage = `/customer/hotel/${booking.hotel_id}`

  const cancel = async()=>{
    if (!(await showConfirm(`Cancel booking #${booking.booking_id}?`, { title: 'Cancel booking?', tone: 'error', confirmText: 'Yes, cancel', cancelText: 'Keep booking' }))) return
    try {
      await axios.put(`http://localhost:4000/api/customer/bookings/${booking.booking_id}/cancel`)
      navigate(roomsPage, { state: { tab: 'rooms', message: 'Booking cancelled.' } })
    } catch (error) {
      showAlert(error.response?.data?.error || 'Failed to cancel booking.', { tone: 'error' })
    }
  }

  const fmt = d => new Date(d).toLocaleDateString('en-CA')

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to={roomsPage} state={{ tab: 'rooms' }} aria-label="Back to rooms" className="btn btn-ghost btn-sm -ml-3 group">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
        Back to rooms
      </Link>

      <div className="card overflow-hidden">
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 px-6 py-6 text-white">
          <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-gold-300/20 blur-3xl" />
          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10 text-gold-300 ring-1 ring-white/15">
                <BedDouble size={22} />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">Room booking</p>
                <h3 className="text-xl font-bold text-white">Booking #{booking.booking_id}</h3>
              </div>
            </div>
            <StatusBadge status={booking.status} className="bg-white" />
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Stay timeline */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-slate-200 p-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays size={13} /> Check-in</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">{fmt(booking.check_in)}</div>
            </div>
            <div className="flex flex-col items-center gap-1 text-xs font-semibold text-brand-600">
              <span className="flex items-center gap-1"><Moon size={13} /> {nights} night{nights === 1 ? '' : 's'}</span>
              <ArrowRight size={16} className="text-slate-300" />
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5 text-xs text-slate-500"><CalendarDays size={13} /> Check-out</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">{fmt(booking.check_out)}</div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm stagger">
            <div>
              <dt className="text-xs text-slate-500">Room</dt>
              <dd className="font-semibold text-slate-900">{booking.room_number}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Bed type</dt>
              <dd className="font-semibold capitalize text-slate-900">{booking.bed_type}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Nights</dt>
              <dd className="font-semibold text-slate-900">{nights}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Price per night</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">{formatMoney(booking.price)}</dd>
            </div>
          </dl>

          <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-5 py-4">
            <span className="text-sm font-semibold text-brand-800">Total</span>
            <span className="text-2xl font-bold text-brand-900 tabular-nums">{formatMoney(total)}</span>
          </div>

          {booking.status==='pending' && (
            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button className="btn btn-soft-danger" onClick={cancel}>Cancel</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
