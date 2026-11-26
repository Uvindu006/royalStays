import { useState } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import Register from './Register.jsx'
import Login from './Login.jsx'
import OwnerHotelDetails from './OwnerHotelDetails.jsx'
import OwnerDashboard from './owner/OwnerDashboard.jsx'
import WorkerDashboard from './worker/WorkerDashboard.jsx'
import CustomerDashboard from './customer/CustomerDashboard.jsx'
import HotelDetails from './customer/HotelDetails.jsx'
import OrderDetails from './customer/OrderDetails.jsx'
import BookingDetails from './customer/BookingDetails.jsx'

const dashboardForRole = role => {
  if (role === 'owner') return '/owner'
  if (role === 'worker') return '/worker'
  if (role === 'customer') return '/customer'
  return '/login'
}

const RequireRole = ({ role, children }) => {
  const { user, loading } = useAuth()

  if (loading) return <div className="py-12 text-center text-slate-600">Checking your session...</div>
  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== role) {
    return <Navigate to={dashboardForRole(user.role)} replace />
  }

  return children
}

const Header = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const handleLogout = async () => {
    try {
      setLogoutError('')
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Could not sign out. Please try again.')
    }
  }
  return (
    <div className="border-b border-sky-500 bg-sky-600">
      <div className="mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
 <h1 className="font-bold text-2xl text-zinc-950">
  RoyalStays
</h1>
        <div className="flex items-center gap-3">
          {user && (
            <button
              className="rounded-md px-3 py-1.5 text-sm bg-rose-600 text-white hover:bg-rose-500"
              onClick={handleLogout}
            >
              Logout
            </button>
          )}
          {logoutError && <span role="alert" className="text-sm text-white">{logoutError}</span>}
        </div>
      </div>
    </div>
  )
}

export default function App(){
  const location = useLocation()
  const { user, loading } = useAuth()
  const hideHeader = location.pathname === '/login' || location.pathname === '/register'

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-slate-600">Checking your session...</div>
  }

  const publicPage = element => user
    ? <Navigate to={dashboardForRole(user.role)} replace />
    : element

  return (
    <div>
      {!hideHeader && <Header />}
      <div className="mx-auto max-w-7xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to={user ? dashboardForRole(user.role) : '/login'} replace />} />
          <Route path="/register" element={publicPage(<Register />)} />
          <Route path="/login" element={publicPage(<Login />)} />
          <Route path="/owner/hotel-details" element={<RequireRole role="owner"><OwnerHotelDetails /></RequireRole>} />
          <Route path="/owner" element={<RequireRole role="owner"><OwnerDashboard /></RequireRole>} />
          <Route path="/worker" element={<RequireRole role="worker"><WorkerDashboard /></RequireRole>} />
          <Route path="/customer" element={<RequireRole role="customer"><CustomerDashboard /></RequireRole>} />
          <Route path="/customer/hotel/:hotelId" element={<RequireRole role="customer"><HotelDetails /></RequireRole>} />
          <Route path="/customer/order/:orderId" element={<RequireRole role="customer"><OrderDetails /></RequireRole>} />
          <Route path="/customer/booking/:bookingId" element={<RequireRole role="customer"><BookingDetails /></RequireRole>} />
          <Route path="*" element={<Navigate to={user ? dashboardForRole(user.role) : '/login'} replace />} />
        </Routes>
      </div>
    </div>
  )
}
