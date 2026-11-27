import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { Alert, Spinner } from '../ui/index.jsx'
import AuthLayout from './AuthLayout.jsx'

export default function Login(){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setMessage('')
    try{
      const { data } = await axios.post('http://localhost:4000/api/auth/login', { email, password })
      await setUser(data.user, data.token)

      if(data.user.role==='owner') {
        try {
          const check = await axios.get(`http://localhost:4000/api/owner/has-hotel/${data.user.user_id}`)
          if (check.data.hasHotel) {
            sessionStorage.setItem('hotel_id', check.data.hotel_id)
            navigate('/owner', { replace: true })
          } else {
            navigate('/owner/hotel-details', { replace: true })
          }
        } catch {
          navigate('/owner', { replace: true })
        }
      }
      else if(data.user.role==='worker') navigate('/worker', { replace: true })
      else navigate('/customer', { replace: true })
    }catch(err){
      setMessage(err.response?.data?.error || 'Login failed')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-bold text-brand-950">Welcome back</h1>
      <p className="mt-2 text-sm text-slate-500">Sign in to manage your RoyalStays account.</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="login-email" className="label">Email</label>
          <div className="input-icon">
            <Mail />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="input py-3"
              value={email}
              onChange={e=>setEmail(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="label">Password</label>
            <span className="mb-1.5 cursor-pointer text-xs font-medium text-slate-500 hover:text-brand-600">
              Forgot your password?
            </span>
          </div>
          <div className="input-icon">
            <Lock />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="input py-3 pr-11"
              value={password}
              onChange={e=>setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={()=>setShowPassword(v=>!v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-90"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {message && <Alert tone="error">{message}</Alert>}

        <button type="submit" className="btn btn-primary btn-lg btn-block group" disabled={submitting}>
          {submitting ? <><Spinner /> Signing in…</> : (
            <>Sign in <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>
          )}
        </button>
      </form>

      <p className="mt-10 text-center text-sm text-slate-500">
        Don't have an account?{' '}
        <Link to="/register" className="link">Create one</Link>
      </p>
    </AuthLayout>
  )
}
