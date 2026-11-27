import { useEffect, useState } from 'react'
import { Briefcase, Utensils, BedDouble, Banknote } from 'lucide-react'
import { DashboardShell } from '../../ui/index.jsx'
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

  const lockedTitle = hasHotel ? undefined : 'Available once you are assigned to a hotel'
  const tabs = [
    { value: 'vacancies', label: 'Vacancies', icon: Briefcase },
    { value: 'foods', label: 'Food Items', icon: Utensils, disabled: !hasHotel, title: lockedTitle },
    { value: 'rooms', label: 'Rooms', icon: BedDouble, disabled: !hasHotel, title: lockedTitle },
    { value: 'payments', label: 'Payments', icon: Banknote, disabled: !hasHotel, title: lockedTitle },
  ]

  return (
    <DashboardShell
      eyebrow="Worker Panel"
      title="Your workspace"
      description={hasHotel ? 'Keep the menu, rooms and payments up to date.' : 'Apply for a role to unlock the rest of your workspace.'}
      tabs={tabs}
      tab={tab}
      onTabChange={setTab}
    >
      {tab==='vacancies' && <Vacancies hasHotel={hasHotel} />}
      {hasHotel && tab==='foods' && <Foods />}
      {hasHotel && tab==='rooms' && <Rooms />}
      {hasHotel && tab==='payments' && <Payments />}
    </DashboardShell>
  )
}
