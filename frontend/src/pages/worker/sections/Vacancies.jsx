import { useEffect, useState } from 'react'
import axios from 'axios'
import { Briefcase, Building2, CalendarClock, Clock, Send, Wallet } from 'lucide-react'
import { EmptyState, SectionHeader, Spinner, toast } from '../../../ui/index.jsx'

export default function Vacancies({ hasHotel = false }) {
  const [vacancies, setVacancies] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [app, setApp] = useState({ applicant_name: '', email: '', contact: '', preferred_shifts: '' })
  const [applyingId, setApplyingId] = useState(null)

  const formatDate = (value) => {
    if (!value) return 'N/A'
    return new Date(value).toLocaleDateString('en-CA')
  }

  const load = async () => {
    try {
      const { data } = await axios.get('http://localhost:4000/api/worker/vacancies')
      setVacancies(data)
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => { load() }, [])

  const apply = async (id) => {
    setApplyingId(id)
    try {
      await axios.post(`http://localhost:4000/api/worker/vacancies/${id}/apply`, app)
      setApp({ applicant_name: '', email: '', contact: '', preferred_shifts: '' })
      toast('Applied! Owner will contact you.', { tone: 'success' })
    } finally {
      setApplyingId(null)
    }
  }

  const fields = [
    ['applicant_name', 'Name'],
    ['email', 'Email'],
    ['contact', 'Contact'],
    ['preferred_shifts', 'Preferred Shifts'],
  ]

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Available Vacancies"
        description={hasHotel ? 'Open roles at your hotel' : 'Apply to roles at hotels near you'}
      />

      {loaded && vacancies.length === 0 && (
        <EmptyState icon={Briefcase} title="No vacancies available right now." text="Check back soon. New roles are posted regularly." />
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {vacancies.map(v => (
          <div key={v.vacancy_id} className="card card-hover flex flex-col overflow-hidden">
            <div className="space-y-3 border-b border-slate-100 bg-gradient-to-br from-brand-50 to-white p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
                <Building2 size={15} /> {v.hotel_name}
              </div>
              <div className="text-lg font-bold text-slate-900">{v.role}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                <span className="flex items-center gap-1.5"><Clock size={14} className="text-slate-400" /> {v.shift}</span>
                <span className="flex items-center gap-1.5"><Wallet size={14} className="text-slate-400" /> {v.salary}</span>
              </div>
              <span className="badge badge-warning"><CalendarClock size={12} /> Deadline: {formatDate(v.deadline)}</span>
            </div>

            <form
              onSubmit={e => { e.preventDefault(); apply(v.vacancy_id) }}
              className="flex flex-1 flex-col gap-2.5 p-5"
            >
              {fields.map(([key, placeholder]) => (
                <input
                  key={key}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  value={app[key]}
                  onChange={e => setApp({ ...app, [key]: e.target.value })}
                  className="input"
                />
              ))}

              <button type="submit" disabled={applyingId !== null} className="btn btn-primary btn-block mt-auto">
                {applyingId === v.vacancy_id ? <Spinner /> : <Send size={15} />} Apply
              </button>
            </form>
          </div>
        ))}
      </div>
    </div>
  )
}
