import { useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, Check, HardHat, Lock, Mail, User, UserRound } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { Alert, Spinner } from '../ui/index.jsx'
import AuthLayout from './AuthLayout.jsx'

const roles = [
  { value: 'owner', label: 'Owner', hint: 'Run a hotel', icon: Building2 },
  { value: 'worker', label: 'Worker', hint: 'Join a team', icon: HardHat },
  { value: 'customer', label: 'Customer', hint: 'Stay & dine', icon: UserRound },
]

export default function Register(){
  const [role, setRole] = useState('owner')
  const [full_name, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setMessage('')
    try{
      const { data } = await axios.post('http://localhost:4000/api/auth/register', { full_name, email, password, role })
      await setUser(data.user, data.token)
      if(role==='owner') navigate('/owner/hotel-details', { replace: true })
      else if(role==='worker') navigate('/worker', { replace: true })
      else navigate('/customer', { replace: true })
    }catch(err){
      setMessage(err.response?.data?.error || err.message)
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-bold text-brand-950">Create your account</h1>
      <p className="mt-2 text-sm text-slate-500">Join RoyalStays and start your journey.</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <fieldset>
          <legend className="label">I am a…</legend>
          <div className="grid grid-cols-3 gap-2.5">
            {roles.map(({ value, label, hint, icon: Icon }) => {
              const active = role === value
              return (
                <label
                  key={value}
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3.5 text-center transition-all duration-200 active:scale-[0.97] ${
                    active
                      ? 'border-brand-500 bg-brand-50 shadow-[0_0_0_3px_rgb(85_98_241/0.15)]'
                      : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'
                  }`}
                >
                  <input type="radio" name="role" value={value} checked={active} onChange={()=>setRole(value)} className="sr-only" />
                  {active && (
                    <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-brand-600 text-white animate-scale-in">
                      <Check size={10} strokeWidth={3.5} />
                    </span>
                  )}
                  <Icon size={22} className={active ? 'text-brand-600' : 'text-slate-400'} />
                  <span className={`text-sm font-semibold ${active ? 'text-brand-800' : 'text-slate-700'}`}>{label}</span>
                  <span className="text-[11px] text-slate-500">{hint}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="reg-name" className="label">Full name</label>
          <div className="input-icon">
            <User />
            <input
              id="reg-name"
              autoComplete="name"
              placeholder="Jane Perera"
              className="input py-3"
              value={full_name}
              onChange={e=>setFullName(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="label">Email</label>
          <div className="input-icon">
            <Mail />
            <input
              id="reg-email"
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
          <label htmlFor="reg-password" className="label">Password</label>
          <div className="input-icon">
            <Lock />
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              className="input py-3"
              value={password}
              onChange={e=>setPassword(e.target.value)}
            />
          </div>
        </div>

        {message && <Alert tone="error">{message}</Alert>}

        <button type="submit" className="btn btn-primary btn-lg btn-block group" disabled={submitting}>
          {submitting ? <><Spinner /> Creating account…</> : (
            <>Sign up <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>
          )}
        </button>
      </form>

      <p className="mt-10 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="link">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
