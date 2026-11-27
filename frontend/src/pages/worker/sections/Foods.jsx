import { useEffect, useState } from 'react'
import axios from 'axios'
import { Ban, CheckCircle2, UtensilsCrossed } from 'lucide-react'
import { Alert, EmptyState, SectionHeader, Spinner, StatusBadge, formatMoney } from '../../../ui/index.jsx'

export default function Foods() {
  const [foods, setFoods] = useState([])
  const [hotelId, setHotelId] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [updating, setUpdating] = useState(null) // `${food_id}:${status}` while a request is in flight

  const load = async () => {
    let hid = sessionStorage.getItem('hotel_id')
    if (!hid) {
      const uid = sessionStorage.getItem('user_id')
      if (uid) {
        const { data } = await axios.get(`http://localhost:4000/api/worker/my-hotel/${uid}`)
        if (data.hotel_id) {
          hid = String(data.hotel_id)
          sessionStorage.setItem('hotel_id', hid)
        }
      }
    }

    if (hid) {
      setHotelId(hid)
      const { data } = await axios.get(`http://localhost:4000/api/worker/hotel/${hid}/foods`)
      setFoods(data)
    }
  }

  useEffect(() => {
    (async () => {
      try {
        await load()
      } finally {
        setLoaded(true)
      }
    })()
  }, [])

  const setStatus = async (f, status) => {
    setUpdating(`${f.food_id}:${status}`)
    try {
      await axios.put(
        `http://localhost:4000/api/worker/foods/${f.food_id}/status`,
        { status }
      )

      // Update UI immediately after successful API response.
      setFoods(prev =>
        prev.map(item =>
          item.food_id === f.food_id ? { ...item, status } : item
        )
      )
    } finally {
      setUpdating(null)
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Food Items" description="Manage availability of food items in your hotel" />

      {loaded && !hotelId && (
        <Alert tone="warning">No assigned hotel found for this worker.</Alert>
      )}

      {loaded && hotelId && foods.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="No food items" text="The owner hasn't added any dishes yet." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {foods.map(f => (
          <div key={f.food_id} className="card card-hover space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="icon-tile bg-gradient-to-br from-gold-50 to-gold-100 text-gold-600">
                <UtensilsCrossed size={20} />
              </span>
              <StatusBadge status={f.status} />
            </div>

            <div>
              <div className="text-lg font-semibold text-slate-900">{f.food_name}</div>
              <div className="text-sm text-slate-500">
                Price: <span className="font-semibold text-slate-800 tabular-nums">{formatMoney(f.price)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setStatus(f, 'available')}
                disabled={updating !== null}
                className={`btn btn-sm ${f.status === 'available' ? 'btn-success' : 'btn-soft-success'}`}
              >
                {updating === `${f.food_id}:available` ? <Spinner /> : <CheckCircle2 size={15} />}
                Available
              </button>

              <button
                onClick={() => setStatus(f, 'sold_out')}
                disabled={updating !== null}
                className={`btn btn-sm ${f.status === 'sold_out' ? 'btn-danger' : 'btn-soft-danger'}`}
              >
                {updating === `${f.food_id}:sold_out` ? <Spinner /> : <Ban size={15} />}
                Sold Out
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
