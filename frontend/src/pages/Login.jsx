import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowRight, Eye, EyeOff, Lock, Mail, MailCheck, UserX } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { Modal, Spinner, toast } from '../ui/index.jsx'
import AuthLayout from './AuthLayout.jsx'

const API_URL = 'http://localhost:4000/api/auth'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const toastError = message => toast(message, { tone: 'error' })

export default function Login(){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resetPopup, setResetPopup] = useState(null) // null | 'no-account' | 'sent'
  const [sendingCode, setSendingCode] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [code, setCode] = useState('')
  const [verifying, setVerifying] = useState(false)
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const sendResetCode = async (isResend = false) => {
    const target = isResend ? resetEmail : email.trim()
    if (!EMAIL_PATTERN.test(target)) {
      toast('Enter your account email above, then click "Forgot your password?"', { tone: 'warning' })
      document.getElementById('login-email')?.focus()
      return
    }
    setSendingCode(true)
    try {
      const { data } = await axios.post(`${API_URL}/forgot-password`, { email: target })
      setResetEmail(data.email || target)
      setCode('')
      setResetPopup('sent')
      if (isResend) toast('A new code has been sent.', { tone: 'success' })
    } catch (err) {
      if (err.response?.data?.code === 'NO_ACCOUNT') {
        setResetEmail(target)
        setResetPopup('no-account')
      } else if (isResend) {
        toastError(err.response?.data?.error || 'Could not send a new code')
      } else {
        toastError(err.response?.data?.error || 'Could not send the verification code')
      }
    } finally {
      setSendingCode(false)
    }
  }

  const verifyCode = async (e) => {
    e.preventDefault()
    setVerifying(true)
    try {
      const { data } = await axios.post(`${API_URL}/reset-password/verify`, { email: resetEmail, code })
      navigate('/reset-password', { state: { token: data.token, email: data.email } })
    } catch (err) {
      toastError(err.response?.data?.error || 'Verification failed')
      setVerifying(false)
    }
  }

  const closePopup = () => {
    if (!sendingCode && !verifying) setResetPopup(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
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
      toastError(err.response?.data?.error || 'Login failed')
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
            <button
              type="button"
              onClick={() => sendResetCode(false)}
              disabled={sendingCode}
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-brand-600 disabled:opacity-60"
            >
              {sendingCode && !resetPopup && <Spinner />}
              {sendingCode && !resetPopup ? 'Sending code…' : 'Forgot your password?'}
            </button>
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

      <Modal open={resetPopup === 'no-account'} onClose={closePopup}>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
          <UserX size={28} />
        </div>
        <div>
          <h4 className="text-lg font-bold">No account with this email</h4>
          <p className="mt-2 text-sm text-slate-600">
            We couldn't find an account for <span className="font-semibold text-slate-900 break-all">{resetEmail}</span>.
            Check the spelling or create a new account.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-secondary" onClick={closePopup}>Try again</button>
          <Link to="/register" className="btn btn-primary">Create account</Link>
        </div>
      </Modal>

      <Modal open={resetPopup === 'sent'} onClose={closePopup}>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
          <MailCheck size={28} />
        </div>
        <div>
          <h4 className="text-lg font-bold">Check your email</h4>
          <p className="mt-2 text-sm text-slate-600">
            We sent a verification code to <span className="font-semibold text-slate-900 break-all">{resetEmail}</span>.
            Click <span className="font-semibold">Verify</span> in the email, or enter the 6-digit code here.
          </p>
        </div>
        <form onSubmit={verifyCode} className="space-y-3">
          <input
            aria-label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className="input py-3 text-center text-2xl font-bold tracking-[0.5em]"
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={verifying || code.length !== 6}>
            {verifying ? <><Spinner /> Verifying…</> : 'Verify code'}
          </button>
        </form>
        <div className="flex items-center justify-between text-sm">
          <button type="button" className="text-slate-500 hover:text-slate-800" onClick={closePopup}>Cancel</button>
          <button
            type="button"
            className="link inline-flex items-center gap-1.5 disabled:opacity-60"
            onClick={() => sendResetCode(true)}
            disabled={sendingCode}
          >
            {sendingCode && <Spinner />} Resend code
          </button>
        </div>
      </Modal>
    </AuthLayout>
  )
}
