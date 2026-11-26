import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Vacancies({ hasHotel = false }) {
  const [vacancies, setVacancies] = useState([])
  const [app, setApp] = useState({ applicant_name: '', email: '', contact: '', preferred_shifts: '' })

  const formatDate = (value) => {
    if (!value) return 'N/A'
    return new Date(value).toLocaleDateString('en-CA')
  }

  const load = async () => {
    const { data } = await axios.get('http://localhost:4000/api/worker/vacancies')
    setVacancies(data)
  }

  useEffect(() => { load() }, [])

  const apply = async (id) => {
    await axios.post(`http://localhost:4000/api/worker/vacancies/${id}/apply`, app)
    setApp({ applicant_name: '', email: '', contact: '', preferred_shifts: '' })
    alert('Applied! Owner will contact you.')
  }

  return (
    <div className="space-y-6">

      {/* Title */}
      <div>
        <h3 className="text-xl font-semibold text-gray-900">Available Vacancies</h3>
        <p className="text-sm text-gray-500">
          {hasHotel ? 'Open roles at your hotel' : 'Apply to roles at hotels near you'}
        </p>
      </div>

      {vacancies.length === 0 && (
        <p className="text-sm text-gray-500">No vacancies available right now.</p>
      )}

      {/* Vacancy Cards */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {vacancies.map(v => (
          <div
            key={v.vacancy_id}
            className="rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition p-5 space-y-3"
          >

            {/* Hotel & Role */}
            <div className="flex flex-col gap-1">
              <div className="text-lg font-medium text-gray-900">{v.hotel_name}</div>
              <span className="inline-flex items-center rounded-full bg-blue-100 text-blue-800 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
                {v.role}
              </span>
            </div>

            {/* Shift & Salary */}
            <div className="flex justify-between text-sm text-gray-600">
              <span>Shift: {v.shift}</span>
              <span>Salary: {v.salary}</span>
            </div>

            {/* Deadline */}
            <div>
              <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800">
                Deadline: {formatDate(v.deadline)}
              </span>
            </div>

            {/* Application Form */}
            <div className="space-y-2">
              <input
                placeholder="Name"
                value={app.applicant_name}
                onChange={e => setApp({ ...app, applicant_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <input
                placeholder="Email"
                value={app.email}
                onChange={e => setApp({ ...app, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <input
                placeholder="Contact"
                value={app.contact}
                onChange={e => setApp({ ...app, contact: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <input
                placeholder="Preferred Shifts"
                value={app.preferred_shifts}
                onChange={e => setApp({ ...app, preferred_shifts: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />

              <button
                onClick={() => apply(v.vacancy_id)}
                className="w-full rounded-lg bg-blue-600 text-white px-3 py-2 text-sm font-medium hover:bg-blue-700 transition"
              >
                Apply
              </button>
            </div>

          </div>
        ))}
      </div>
    </div>
  )
}
