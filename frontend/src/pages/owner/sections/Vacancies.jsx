import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Vacancies(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [vacancies, setVacancies] = useState([])
  const [role, setRole] = useState('')
  const [salary, setSalary] = useState('')
  const [shift, setShift] = useState('')
  const [qualifications, setQualifications] = useState('')
  const [deadline, setDeadline] = useState('')

  const load = async ()=>{
    const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/vacancies`)
    setVacancies(data)
  }
  useEffect(()=>{ load() },[])

  const add = async()=>{
    await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/vacancies`, { role, salary, shift, qualifications, deadline })
    setRole(''); setSalary(''); setShift(''); setQualifications(''); setDeadline(''); load()
  }

  const formatDate = (value) => {
    if (!value) return ''
    return new Date(value).toLocaleDateString('en-CA')
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium">Vacancies</h3>
      <div className="rounded-lg border border-slate-200 bg-white p-3 grid sm:grid-cols-2 gap-2">
        <input className="rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Role" value={role} onChange={e=>setRole(e.target.value)} />
        <input className="rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Salary" value={salary} onChange={e=>setSalary(e.target.value)} />
        <input className="rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Shift" value={shift} onChange={e=>setShift(e.target.value)} />
        <textarea className="min-h-20 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Qualifications" value={qualifications} onChange={e=>setQualifications(e.target.value)} />
        <input className="rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)} />
        <button className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm text-white hover:opacity-90" onClick={add}>Create Vacancy</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {vacancies.map(v=> (
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1" key={v.vacancy_id}>
            <div className="font-medium">{v.role}</div>
            <div className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs uppercase tracking-wide">Salary: {v.salary}</div>
            <div className="text-sm text-slate-700">Shift: {v.shift}</div>
            <div className="text-sm text-slate-600">Deadline: {formatDate(v.deadline)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
