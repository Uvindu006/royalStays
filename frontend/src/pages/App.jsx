import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { Logo, PageLoader, Spinner } from '../ui/index.jsx'
import Register from './Register.jsx'
import Login from './Login.jsx'
import ResetPassword from './ResetPassword.jsx'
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

  if (loading) return <PageLoader label="Checking your session…" />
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
  const [signingOut, setSigningOut] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleLogout = async () => {
    try {
      setLogoutError('')
      setSigningOut(true)
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Could not sign out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-all duration-300 ${
        scrolled ? 'border-slate-200 bg-white/85 shadow-[0_8px_24px_-12px_rgb(15_23_42/0.15)]' : 'border-transparent bg-white/60'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="transition-opacity hover:opacity-85">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          {logoutError && <span role="alert" className="hidden text-sm text-rose-600 sm:inline">{logoutError}</span>}
          {user && (
            <>
              <div className="hidden items-center gap-3 sm:flex">
                <div className="text-right leading-tight">
                  <div className="text-sm font-semibold text-slate-900">{user.full_name}</div>
                  <div className="text-xs capitalize text-slate-500">{user.role}</div>
                </div>
                <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-gold-200 to-gold-400 text-sm font-bold text-brand-950 ring-2 ring-white shadow">
                  {user.full_name?.trim().charAt(0).toUpperCase() || '?'}
                </div>
              </div>
              <span className="hidden h-8 w-px bg-slate-200 sm:block" />
              <button className="btn btn-danger btn-sm" onClick={handleLogout} disabled={signingOut}>
                {signingOut ? <Spinner /> : <LogOut size={15} />}
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default function App(){
  const location = useLocation()
  const { user, loading } = useAuth()
  const hideHeader = ['/login', '/register', '/reset-password'].includes(location.pathname)

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-5 animate-fade-in">
          <Logo />
          <Spinner className="text-2xl text-brand-500" />
        </div>
      </div>
    )
  }

  const publicPage = element => user
    ? <Navigate to={dashboardForRole(user.role)} replace />
    : element

  return (
    <div className="min-h-screen">
      {!hideHeader && <Header />}
      <main
        key={location.pathname}
        className={`animate-fade-up ${hideHeader ? '' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6'}`}
      >
        <Routes>
          <Route path="/" element={<Navigate to={user ? dashboardForRole(user.role) : '/login'} replace />} />
          <Route path="/register" element={publicPage(<Register />)} />
          <Route path="/login" element={publicPage(<Login />)} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/owner/hotel-details" element={<RequireRole role="owner"><OwnerHotelDetails /></RequireRole>} />
          <Route path="/owner" element={<RequireRole role="owner"><OwnerDashboard /></RequireRole>} />
          <Route path="/worker" element={<RequireRole role="worker"><WorkerDashboard /></RequireRole>} />
          <Route path="/customer" element={<RequireRole role="customer"><CustomerDashboard /></RequireRole>} />
          <Route path="/customer/hotel/:hotelId" element={<RequireRole role="customer"><HotelDetails /></RequireRole>} />
          <Route path="/customer/order/:orderId" element={<RequireRole role="customer"><OrderDetails /></RequireRole>} />
          <Route path="/customer/booking/:bookingId" element={<RequireRole role="customer"><BookingDetails /></RequireRole>} />
          <Route path="*" element={<Navigate to={user ? dashboardForRole(user.role) : '/login'} replace />} />
        </Routes>
      </main>
    </div>
  )
}
