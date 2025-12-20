import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom'
import Register from './Register.jsx'
import Login from './Login.jsx'
import OwnerHotelDetails from './OwnerHotelDetails.jsx'
import OwnerDashboard from './owner/OwnerDashboard.jsx'
import WorkerDashboard from './worker/WorkerDashboard.jsx'
import CustomerDashboard from './customer/CustomerDashboard.jsx'
import HotelDetails from './customer/HotelDetails.jsx'
import OrderDetails from './customer/OrderDetails.jsx'
import BookingDetails from './customer/BookingDetails.jsx'

const Header = () => {
  const role = localStorage.getItem('role')
  const logout = () => {
    localStorage.removeItem('role')
    localStorage.removeItem('user_id')
    localStorage.removeItem('hotel_id')
    window.location.replace('/login')
  }
  return (
    <div className="border-b border-sky-500 bg-sky-600">
      <div className="mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
 <h1 className="font-bold text-2xl text-zinc-950">
  RoyalStays
</h1>
        <div className="flex items-center gap-3">
          {role && (
            <button
              className="rounded-md px-3 py-1.5 text-sm bg-rose-600 text-white hover:bg-rose-500"
              onClick={logout}
            >
              Logout
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function App(){
  const location = useLocation()
  const hideHeader = location.pathname === '/login' || location.pathname === '/register'
  return (
    <div>
      {!hideHeader && <Header />}
      <div className="mx-auto max-w-7xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/owner/hotel-details" element={<OwnerHotelDetails />} />
          <Route path="/owner" element={<OwnerDashboard />} />
          <Route path="/worker" element={<WorkerDashboard />} />
          <Route path="/customer" element={<CustomerDashboard />} />
          <Route path="/customer/hotel/:hotelId" element={<HotelDetails />} />
          <Route path="/customer/order/:orderId" element={<OrderDetails />} />
          <Route path="/customer/booking/:bookingId" element={<BookingDetails />} />
        </Routes>
      </div>
    </div>
  )
}
