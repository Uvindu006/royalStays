import { useEffect, useState } from 'react'
import axios from 'axios'

export default function Food(){
  const hotelId = sessionStorage.getItem('hotel_id')
  const [foods, setFoods] = useState([])
  const [food_name, setFoodName] = useState('')
  const [price, setPrice] = useState('')

  const load = async ()=>{
    const { data } = await axios.get(`http://localhost:4000/api/owner/hotel/${hotelId}/foods`)
    setFoods(data)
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
    <div className="space-y-4">
      <h3 className="text-lg font-medium">Food Items</h3>
      <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col sm:flex-row gap-2">
        <input className="flex-1 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Food name" value={food_name} onChange={e=>setFoodName(e.target.value)} />
        <input className="w-32 rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Price" value={price} onChange={e=>setPrice(e.target.value)} />
        <button className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm text-white hover:opacity-90" onClick={add}>Add</button>
      </div>
    
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {foods.map(f=> (
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2" key={f.food_id}>
            <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={f.food_name} onChange={e=>setFoods(foods.map(x=>x.food_id===f.food_id?{...x, food_name:e.target.value}:x))} />
            <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" value={f.price} onChange={e=>setFoods(foods.map(x=>x.food_id===f.food_id?{...x, price:e.target.value}:x))} />
            {f.status && (
              <div className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-sm font-medium text-slate-700">
                {f.status.toString().toLowerCase().replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}
              </div>
            )}
            <div className="flex justify-end">
              <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-sky-50" onClick={()=>update(f)}>Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
