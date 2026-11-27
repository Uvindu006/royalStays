import { useEffect, useState } from 'react'
import axios from 'axios'
import { Briefcase, CalendarClock, Clock, Plus, Wallet } from 'lucide-react'
import { EmptyState, SectionHeader } from '../../../ui/index.jsx'

export default function Vacancies(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [vacancies, setVacancies] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [role, setRole] = useState('')
  const [salary, setSalary] = useState('')
  const [shift, setShift] = useState('')
  const [qualifications, setQualifications] = useState('')
  const [deadline, setDeadline] = useState('')

  const load = async ()=>{
    try {
      const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/vacancies`)
      setVacancies(data)
    } finally {
      setLoaded(true)
    }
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
    <div className="space-y-6">
      <SectionHeader title="Vacancies" description="Post open roles so workers can apply." />

      <form onSubmit={e=>{ e.preventDefault(); add() }} className="card grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="vac-role">Role</label>
          <input id="vac-role" className="input" placeholder="Receptionist" value={role} onChange={e=>setRole(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="vac-salary">Salary</label>
          <input id="vac-salary" className="input" placeholder="Salary" value={salary} onChange={e=>setSalary(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="vac-shift">Shift</label>
          <input id="vac-shift" className="input" placeholder="Night shift" value={shift} onChange={e=>setShift(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="vac-deadline">Deadline</label>
          <input id="vac-deadline" className="input" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="vac-quals">Qualifications</label>
          <textarea id="vac-quals" className="input min-h-20" placeholder="Qualifications" value={qualifications} onChange={e=>setQualifications(e.target.value)} />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <button type="submit" className="btn btn-primary"><Plus size={16} /> Create Vacancy</button>
        </div>
      </form>

      {loaded && vacancies.length === 0 && (
        <EmptyState icon={Briefcase} title="No open vacancies" text="Roles you post will appear here." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {vacancies.map(v=> (
          <div className="card card-hover space-y-4 p-5" key={v.vacancy_id}>
            <div className="flex items-center gap-3">
              <span className="icon-tile h-10 w-10"><Briefcase size={18} /></span>
              <div className="font-semibold text-slate-900">{v.role}</div>
            </div>
            <div className="space-y-2 text-sm text-slate-600">
              <div className="flex items-center gap-2"><Wallet size={15} className="text-slate-400" /> Salary: <span className="font-medium text-slate-800">{v.salary}</span></div>
              <div className="flex items-center gap-2"><Clock size={15} className="text-slate-400" /> Shift: <span className="font-medium text-slate-800">{v.shift}</span></div>
            </div>
            <span className="badge badge-warning"><CalendarClock size={12} /> Deadline: {formatDate(v.deadline)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
