import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldAlert } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { Spinner, toast } from '../ui/index.jsx'
import AuthLayout from './AuthLayout.jsx'

const API_URL = 'http://localhost:4000/api/auth'

function tokenFromHash(hash) {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('token')
  return value && /^[0-9a-f]{64}$/.test(value) ? value : null
}

export default function ResetPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, setUser } = useAuth()

  // 'checking' | 'ready' | 'invalid' | 'done'
  const [status, setStatus] = useState('checking')
  const [token, setToken] = useState(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    // Came from typing the code on the login page: already verified.
    if (location.state?.token) {
      setToken(location.state.token)
      setEmail(location.state.email || '')
      setStatus('ready')
      return
    }

    // Came from the "Verify" button in the email: /reset-password#token=...
    const linkToken = tokenFromHash(location.hash)
    // Drop the token from the address bar / history.
    navigate('/reset-password', { replace: true })
    if (!linkToken) {
      setError('This reset link is invalid or has expired.')
      setStatus('invalid')
      return
    }
    axios.post(`${API_URL}/reset-password/verify`, { token: linkToken })
      .then(({ data }) => {
        setToken(data.token)
        setEmail(data.email)
        setStatus('ready')
      })
      .catch(err => {
        setError(err.response?.data?.error || 'This reset link is invalid or has expired.')
        setStatus('invalid')
      })
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!password) return toast('Please enter a new password.', { tone: 'warning' })
    if (password !== confirm) return toast('Passwords do not match.', { tone: 'warning' })
    setSubmitting(true)
    try {
      await axios.post(`${API_URL}/reset-password`, { token, password })
      // All sessions were revoked server-side; clear this tab's too.
      if (user) await setUser(null)
      setStatus('done')
    } catch (err) {
      toast(err.response?.data?.error || 'Could not reset password', { tone: 'error' })
      setSubmitting(false)
    }
  }

  const backToLogin = (
    <Link to="/login" className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
      <ArrowLeft size={15} /> Back to sign in
    </Link>
  )

  if (status === 'checking') {
    return (
      <AuthLayout>
        <div className="flex flex-col items-center gap-4 py-16 text-slate-500">
          <Spinner className="text-2xl text-brand-500" />
          Verifying your reset link…
        </div>
      </AuthLayout>
    )
  }

  if (status === 'invalid') {
    return (
      <AuthLayout>
        <div className="grid h-14 w-14 place-items-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
          <ShieldAlert size={28} />
        </div>
        <h1 className="mt-6 font-display text-3xl font-bold text-brand-950">Link expired</h1>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <p className="mt-2 text-sm text-slate-500">
          Go back to sign in, enter your email, and click "Forgot your password?" to get a new code.
        </p>
        {backToLogin}
      </AuthLayout>
    )
  }

  if (status === 'done') {
    return (
      <AuthLayout>
        <div className="grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
          <CheckCircle2 size={28} />
        </div>
        <h1 className="mt-6 font-display text-3xl font-bold text-brand-950">Password updated</h1>
        <p className="mt-2 text-sm text-slate-500">
          Your password has been changed. You can now sign in with your new password.
        </p>
        <Link to="/login" replace className="btn btn-primary btn-lg btn-block mt-8">Sign in</Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <KeyRound size={26} />
      </div>
      <h1 className="mt-6 font-display text-3xl font-bold text-brand-950">Create a new password</h1>
      <p className="mt-2 text-sm text-slate-500">
        {email ? <>Choose a new password for <span className="font-semibold text-slate-800 break-all">{email}</span>.</> : 'Choose a new password for your account.'}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="new-password" className="label">New password</label>
          <div className="input-icon">
            <Lock />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Enter a new password"
              className="input py-3 pr-11"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-90"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className="label">Confirm new password</label>
          <div className="input-icon">
            <Lock />
            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              className="input py-3"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
            />
          </div>
        </div>


        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting ? <><Spinner /> Updating…</> : 'Update password'}
        </button>
      </form>

      {backToLogin}
    </AuthLayout>
  )
}
