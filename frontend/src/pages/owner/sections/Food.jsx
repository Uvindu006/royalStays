import { useEffect, useState } from 'react'
import axios from 'axios'
import { Plus, Save, UtensilsCrossed } from 'lucide-react'
import { EmptyState, SectionHeader, Spinner, StatusBadge, toast } from '../../../ui/index.jsx'

export default function Food(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [foods, setFoods] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [food_name, setFoodName] = useState('')
  const [price, setPrice] = useState('')
  const [adding, setAdding] = useState(false)
  const [savingId, setSavingId] = useState(null)

  const load = async ()=>{
    try {
      const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/foods`)
      setFoods(data)
    } finally {
      setLoaded(true)
    }
  }
  useEffect(()=>{ load() },[])

  // Returns a message describing what is missing, or null when the food can be saved
  const foodProblem = (name, amount) => {
    const n = String(name ?? '').trim()
    const p = String(amount ?? '').trim()
    if (!n && !p) return 'Please enter the food name and price.'
    if (!n) return 'Please enter the food name.'
    if (!p) return 'Please enter the price.'
    if (!Number.isFinite(Number(p)) || Number(p) < 0) return 'Price must be a number of 0 or more.'
    return null
  }

  const add = async()=>{
    const problem = foodProblem(food_name, price)
    if (problem) return toast(problem, { tone: 'warning' })
    setAdding(true)
    try {
      await axios.post(`http://localhost:4000/api/owner/hotel/${hotelId}/foods`,{ food_name: food_name.trim(), price: Number(price) })
      toast(`Added ${food_name.trim()} to the menu.`, { tone: 'success' })
      setFoodName(''); setPrice('')
      await load()
    } catch (error) {
      toast(error.response?.data?.error || 'Failed to add food item', { tone: 'error' })
    } finally {
      setAdding(false)
    }
  }
  const update = async(f)=>{
    const problem = foodProblem(f.food_name, f.price)
    if (problem) return toast(problem, { tone: 'warning' })
    setSavingId(f.food_id)
    try {
      await axios.put(`http://localhost:4000/api/owner/foods/${f.food_id}`, { food_name: String(f.food_name).trim(), price: Number(f.price) })
      toast('Food item updated.', { tone: 'success' })
      await load()
    } catch (error) {
      toast(error.response?.data?.error || 'Failed to update food item', { tone: 'error' })
    } finally {
      setSavingId(null)
    }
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
          <label className="label" htmlFor="food-price">Unit price (LKR)</label>
          <input id="food-price" type="number" min="0" step="0.01" className="input" placeholder="Price" value={price} onChange={e=>setPrice(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={adding}>{adding ? <Spinner /> : <Plus size={16} />} Add</button>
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
              <label className="label">Unit price (LKR)</label>
              <input type="number" min="0" step="0.01" className="input" value={f.price} onChange={e=>setFoods(foods.map(x=>x.food_id===f.food_id?{...x, price:e.target.value}:x))} />
            </div>
            <div className="flex justify-end pt-1">
              <button className="btn btn-secondary btn-sm" onClick={()=>update(f)} disabled={savingId !== null}>{savingId === f.food_id ? <Spinner /> : <Save size={14} />} Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
