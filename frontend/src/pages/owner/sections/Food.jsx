import { useEffect, useState } from 'react'
import axios from 'axios'
import { Plus, Save, UtensilsCrossed } from 'lucide-react'
import { EmptyState, SectionHeader, StatusBadge } from '../../../ui/index.jsx'

export default function Food(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [foods, setFoods] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [food_name, setFoodName] = useState('')
  const [price, setPrice] = useState('')

  const load = async ()=>{
    try {
      const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/foods`)
      setFoods(data)
    } finally {
      setLoaded(true)
    }
  }
  useEffect(()=>{ load() },[])

  const add = async()=>{
    await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/foods`,{ food_name, price })
    setFoodName(''); setPrice(''); load()
  }
  const update = async(f)=>{
    await axios.put(`http://localhost:4000/api/owner/foods/${f.food_id}`, { food_name: f.food_name, price: f.price })
    load()
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Food Items" description="Add dishes to your menu and keep prices current." />

      <form
        onSubmit={e=>{ e.preventDefault(); add() }}
        className="card grid items-end gap-3 p-5 sm:grid-cols-[1fr_10rem_auto]"
      >
        <div>
          <label className="label" htmlFor="food-name">Food name</label>
          <input id="food-name" className="input" placeholder="Chicken kottu" value={food_name} onChange={e=>setFoodName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="food-price">Price (Rs.)</label>
          <input id="food-price" className="input" placeholder="Price" value={price} onChange={e=>setPrice(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary"><Plus size={16} /> Add</button>
      </form>

      {loaded && foods.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="Your menu is empty" text="Add your first dish using the form above." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger">
        {foods.map(f=> (
          <div className="card card-hover space-y-3 p-5" key={f.food_id}>
            <div className="flex items-center justify-between">
              <span className="icon-tile h-10 w-10 bg-gradient-to-br from-gold-50 to-gold-100 text-gold-600">
                <UtensilsCrossed size={18} />
              </span>
              {f.status && <StatusBadge status={f.status} />}
            </div>
            <div>
              <label className="label">Name</label>
              <input className="input" value={f.food_name} onChange={e=>setFoods(foods.map(x=>x.food_id===f.food_id?{...x, food_name:e.target.value}:x))} />
            </div>
            <div>
              <label className="label">Price (Rs.)</label>
              <input className="input" value={f.price} onChange={e=>setFoods(foods.map(x=>x.food_id===f.food_id?{...x, price:e.target.value}:x))} />
            </div>
            <div className="flex justify-end pt-1">
              <button className="btn btn-secondary btn-sm" onClick={()=>update(f)}><Save size={14} /> Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
