import { useEffect, useState } from 'react'
import axios from 'axios'
import { Mail, UserPlus, Users } from 'lucide-react'
import { Alert, EmptyState, SectionHeader } from '../../../ui/index.jsx'

export default function Staff(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [workers, setWorkers] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Chef')
  const [salary, setSalary] = useState('')
  const [msg, setMsg] = useState('')
  const [msgTone, setMsgTone] = useState('success')

  const load = async ()=>{
    try {
      const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/workers`)
      setWorkers(data)
    } finally {
      setLoaded(true)
    }
  }
  useEffect(()=>{ load() },[])

  const add = async()=>{
    try{
      await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/workers`, { email, role, salary })
      setMsgTone('success')
      setMsg('Worker account created')
      setEmail(''); setRole('Chef'); setSalary('');
      load()
    }catch(err){
      setMsgTone('error')
      setMsg(err.response?.data?.error || 'Failed to create worker')
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Staff" description="Add workers to your hotel by their account email." />

      <form
        onSubmit={e=>{ e.preventDefault(); add() }}
        className="card grid items-end gap-3 p-5 sm:grid-cols-[1fr_10rem_8rem_auto]"
      >
        <div>
          <label className="label" htmlFor="staff-email">Worker email</label>
          <input id="staff-email" className="input" placeholder="worker@example.com" value={email} onChange={e=>setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="staff-role">Role</label>
          <input id="staff-role" className="input" placeholder="Role" value={role} onChange={e=>setRole(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="staff-salary">Salary</label>
          <input id="staff-salary" className="input" placeholder="Salary" value={salary} onChange={e=>setSalary(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary"><UserPlus size={16} /> Create</button>
      </form>

      {msg && <Alert tone={msgTone} onDismiss={()=>setMsg('')}>{msg}</Alert>}

      {loaded && workers.length === 0 && (
        <EmptyState icon={Users} title="No staff yet" text="Workers you add will show up here." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {workers.map(w=> (
          <div className="card card-hover flex items-center gap-4 p-5" key={w.worker_id}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-lg font-bold text-white shadow-md shadow-brand-900/20">
              {w.full_name?.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <div className="min-w-0 space-y-1">
              <div className="truncate font-semibold text-slate-900">{w.full_name}</div>
              <span className="badge badge-brand">{w.role}</span>
              <div className="flex items-center gap-1.5 truncate text-sm text-slate-500">
                <Mail size={13} className="shrink-0" /> {w.email}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
