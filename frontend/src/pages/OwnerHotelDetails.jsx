import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

export default function OwnerHotelDetails(){
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [tax_vat, setTaxVat] = useState('')
  const [contact, setContact] = useState('')
  const [opening_hours, setOpeningHours] = useState('')
  const [policies, setPolicies] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    try{
      const { data } = await axios.post('http://localhost:4000/api/owner/hotel', { name, address, tax_vat, contact, opening_hours, policies })
      sessionStorage.setItem('hotel_id', data.hotel_id)
      navigate('/owner', { replace: true })
    }catch(err){
      setMessage(err.response?.data?.error || err.message)
    }
  }

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow">
      <h2 className="text-xl font-semibold tracking-tight">Hotel Details</h2>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Hotel Name" value={name} onChange={e=>setName(e.target.value)} />
        <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Address" value={address} onChange={e=>setAddress(e.target.value)} />
        <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Tax/VAT" value={tax_vat} onChange={e=>setTaxVat(e.target.value)} />
        <input className="w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Contact" value={contact} onChange={e=>setContact(e.target.value)} />
        <textarea className="min-h-20 w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Opening Hours" value={opening_hours} onChange={e=>setOpeningHours(e.target.value)} />
        <textarea className="min-h-24 w-full rounded-md bg-white border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" placeholder="Policies" value={policies} onChange={e=>setPolicies(e.target.value)} />
        <button className="w-full rounded-md bg-[var(--primary)] px-3 py-2 text-sm font-medium text-white hover:opacity-90" type="submit">Save & Continue</button>
        {message && <p className="rounded-md border border-yellow-600 bg-yellow-900/30 px-3 py-2 text-sm text-yellow-200">{message}</p>}
      </form>
    </div>
  )
}
