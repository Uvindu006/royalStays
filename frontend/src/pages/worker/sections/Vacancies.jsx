import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Vacancies(){
  const [vacancies, setVacancies] = useState([])
  const [app, setApp] = useState({ applicant_name:'', email:'', contact:'', preferred_shifts:'' })

  const load = async ()=>{
    const { data } = await axios.get('http://localhost:4000/api/worker/vacancies')
    setVacancies(data)
  }
  useEffect(()=>{ load() },[])

  const apply = async(id)=>{
    await axios.post(`http://localhost:4000/api/worker/vacancies/${id}/apply`, app)
    setApp({ applicant_name:'', email:'', contact:'', preferred_shifts:'' })
    alert('Applied! Owner will contact you.')
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium">Available Vacancies</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {vacancies.map(v=> (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 space-y-2" key={v.vacancy_id}>
            <div className="font-medium">{v.hotel_name}</div>
            <div className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 text-xs uppercase tracking-wide">{v.role}</div>
            <div className="text-sm">Shift: {v.shift}</div>
            <div className="text-sm text-[var(--muted)]">Salary: {v.salary}</div>
            <div className="grid gap-2 pt-1">
              <input className="rounded-md bg-[#0e1426] border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Name" value={app.applicant_name} onChange={e=>setApp({...app, applicant_name:e.target.value})} />
              <input className="rounded-md bg-[#0e1426] border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Email" value={app.email} onChange={e=>setApp({...app, email:e.target.value})} />
              <input className="rounded-md bg-[#0e1426] border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Contact" value={app.contact} onChange={e=>setApp({...app, contact:e.target.value})} />
              <input className="rounded-md bg-[#0e1426] border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Preferred Shifts" value={app.preferred_shifts} onChange={e=>setApp({...app, preferred_shifts:e.target.value})} />
              <button className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[#0e1426]" onClick={()=>apply(v.vacancy_id)}>Apply</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
