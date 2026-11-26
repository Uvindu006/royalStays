import { useEffect, useState } from 'react'
import { Briefcase, Utensils, BedDouble, Banknote } from 'lucide-react'
import Vacancies from './sections/Vacancies.jsx'
import Foods from './sections/Foods.jsx'
import Rooms from './sections/Rooms.jsx'
import Payments from './sections/Payments.jsx'

export default function WorkerDashboard(){
  const [tab, setTab] = useState('vacancies')
  const [hasHotel, setHasHotel] = useState(false)

  useEffect(()=>{
    (async()=>{
      const uid = sessionStorage.getItem('user_id')
      if (uid) {
        try {
          const res = await fetch(`http://localhost:4000/api/worker/my-hotel/${uid}`, {
            headers: { Authorization: `Bearer ${sessionStorage.getItem('auth_token')}` },
          })
          const data = await res.json()
          setHasHotel(!!data.hotel_id)
          if (!data.hotel_id) setTab('vacancies')
        } catch {
          setHasHotel(false)
          setTab('vacancies')
        }
      }
    })()
  },[])
  return (
    <div>
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#f0f9ff] via-[#f0f9ff] to-[#f0f9ff] text-gray-900">
        {/* Top bar with title and logout */}
        <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-[#f0f9ff]/70 bg-[#f0f9ff] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 h-12 flex items-center justify-between">
            <div className="text-lg font-bold">🛠️ Worker Panel</div>
            
          </div>
        </header>

        {/* Tabs header */}
        <header className="sticky top-12 z-10 backdrop-blur supports-[backdrop-filter]:bg-[#f0f9ff]/70 bg-[#f0f9ff] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center">
            <nav className="grid grid-cols-4 gap-2 w-full">
              <button onClick={() => setTab('vacancies')} className={`tab-btn w-full justify-center ${tab === 'vacancies' ? 'tab-active' : ''}`}>
                <Briefcase size={18} /> <span className="hidden sm:inline">Vacancies</span>
              </button>
              <button disabled={!hasHotel} onClick={() => setTab('foods')} className={`tab-btn w-full justify-center ${tab === 'foods' ? 'tab-active' : ''}`}>
                <Utensils size={18} /> <span className="hidden sm:inline">Food Items</span>
              </button>
              <button disabled={!hasHotel} onClick={() => setTab('rooms')} className={`tab-btn w-full justify-center ${tab === 'rooms' ? 'tab-active' : ''}`}>
                <BedDouble size={18} /> <span className="hidden sm:inline">Rooms</span>
              </button>
              <button disabled={!hasHotel} onClick={() => setTab('payments')} className={`tab-btn w-full justify-center ${tab === 'payments' ? 'tab-active' : ''}`}>
                <Banknote size={18} /> <span className="hidden sm:inline">Payments</span>
              </button>
            </nav>
          </div>
        </header>

        {/* Main content */}
        <main className="max-w-6xl mx-auto px-4 py-6">
          <div className="rounded-2xl border border-slate-200 bg-[#f0f9ff] shadow-lg">
            <div className="p-4">
              {tab==='vacancies' && <Vacancies hasHotel={hasHotel} />}
              {hasHotel && tab==='foods' && <Foods />}
              {hasHotel && tab==='rooms' && <Rooms />}
              {hasHotel && tab==='payments' && <Payments />}
            </div>
          </div>
        </main>
      </div>

      {/* Custom button styles for tabs to match Owner UI */}
      <style>
        {`
          .tab-btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 12px;
            border-radius: 10px;
            background: transparent;
            color: inherit;
            transition: background 0.2s ease, transform 0.08s ease;
          }
          .tab-btn:hover { background: rgba(59, 130, 246, 0.18); }
          .dark .tab-btn:hover { background: rgba(59, 130, 246, 0.25); }
          .tab-active {
            background: linear-gradient(90deg, rgba(59,130,246,0.35), rgba(6,182,212,0.35));
            font-weight: 600;
          }
        `}
      </style>
    </div>
  )
}
