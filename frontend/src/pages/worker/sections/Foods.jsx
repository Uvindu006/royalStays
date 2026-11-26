import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Foods() {
  const [foods, setFoods] = useState([])
  const [hotelId, setHotelId] = useState(null)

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
      await load()
    })()
  }, [])

  const setStatus = async (f, status) => {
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
  }

  return (
    <div className="space-y-6">

      {/* Title */}
      <div>
        <h3 className="text-xl font-semibold tracking-tight text-gray-900">
          Food Items
        </h3>
        <p className="text-sm text-gray-500">
          Manage availability of food items in your hotel
        </p>
      </div>

      {/* No Hotel */}
      {!hotelId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No assigned hotel found for this worker.
        </div>
      )}

      {/* Food Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {foods.map(f => (
          <div
            key={f.food_id}
            className="group rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-200"
          >
            <div className="p-5 space-y-4">

              {/* Food Name */}
              <div className="text-lg font-medium text-gray-900">
                {f.food_name}
              </div>

              {/* Price */}
              <div className="text-sm text-gray-500">
                Price: <span className="font-medium text-gray-800">Rs. {f.price}</span>
              </div>

              {/* Status Badge */}
              <div>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide
                    ${
                      f.status === 'available'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }
                  `}
                >
                  {f.status.replace('_', ' ')}
                </span>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStatus(f, 'available')}
                  className="flex-1 rounded-lg bg-green-500 px-3 py-2 text-sm font-medium text-white hover:bg-green-600 transition"
                >
                  Mark Available
                </button>

                <button
                  onClick={() => setStatus(f, 'sold_out')}
                  className="flex-1 rounded-lg bg-red-500 px-3 py-2 text-sm font-medium text-white hover:bg-red-600 transition"
                >
                  Mark Sold Out
                </button>
              </div>

            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
