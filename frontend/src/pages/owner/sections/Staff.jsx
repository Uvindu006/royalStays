import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Staff(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [workers, setWorkers] = useState([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Chef')
  const [salary, setSalary] = useState('')
  const [msg, setMsg] = useState('')

  const load = async ()=>{
    const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/workers`)
    setWorkers(data)
  }
  useEffect(()=>{ load() },[])

  const add = async()=>{
    try{
      await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/workers`, { email, role, salary })
      setMsg('Worker account created')
      setEmail(''); setRole('Chef'); setSalary('');
      load()
    }catch(err){
      setMsg(err.response?.data?.error || 'Failed to create worker')
    }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium">Staff</h3>
      <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col sm:flex-row gap-2">
        <input className="flex-1 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Worker email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input className="w-40 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Role" value={role} onChange={e=>setRole(e.target.value)} />
        <input className="w-32 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Salary" value={salary} onChange={e=>setSalary(e.target.value)} />
        <button className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm text-white hover:opacity-90" onClick={add}>Create</button>
      </div>
      {msg && <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">{msg}</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {workers.map(w=> (
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1" key={w.worker_id}>
            <div className="font-medium">{w.full_name}</div>
            <div className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs uppercase tracking-wide">{w.role}</div>
            <div className="text-sm text-slate-600">{w.email}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
