import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2 } from 'lucide-react'
import { Alert, Spinner } from '../ui/index.jsx'

export default function OwnerHotelDetails(){
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [tax_vat, setTaxVat] = useState('')
  const [contact, setContact] = useState('')
  const [opening_hours, setOpeningHours] = useState('')
  const [policies, setPolicies] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try{
      const { data } = await axios.post('http://localhost:4000/api/owner/hotel', { name, address, tax_vat, contact, opening_hours, policies })
      sessionStorage.setItem('hotel_id', data.hotel_id)
      navigate('/owner', { replace: true })
    }catch(err){
      setMessage(err.response?.data?.error || err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 text-center">
        <div className="icon-tile mx-auto mb-4 h-14 w-14 rounded-2xl animate-float">
          <Building2 size={26} />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-500">Getting started</p>
        <h2 className="mt-2 font-display text-3xl font-bold text-brand-950">Tell us about your hotel</h2>
        <p className="mt-2 text-sm text-slate-500">These details appear to guests when they browse RoyalStays.</p>
      </div>

      <form className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8" onSubmit={submit}>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="hotel-name">Hotel name</label>
          <input id="hotel-name" className="input" placeholder="The Royal Palms" value={name} onChange={e=>setName(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="hotel-address">Address</label>
          <input id="hotel-address" className="input" placeholder="12 Galle Road, Colombo" value={address} onChange={e=>setAddress(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="hotel-tax">Tax / VAT</label>
          <input id="hotel-tax" className="input" placeholder="Tax/VAT" value={tax_vat} onChange={e=>setTaxVat(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="hotel-contact">Contact</label>
          <input id="hotel-contact" className="input" placeholder="+94 11 234 5678" value={contact} onChange={e=>setContact(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="hotel-hours">Opening hours</label>
          <textarea id="hotel-hours" className="input min-h-20" placeholder="Mon–Sun, 24 hours" value={opening_hours} onChange={e=>setOpeningHours(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="hotel-policies">Policies</label>
          <textarea id="hotel-policies" className="input min-h-24" placeholder="Check-in from 2 PM, check-out by 11 AM…" value={policies} onChange={e=>setPolicies(e.target.value)} />
        </div>
        {message && <Alert tone="error" className="sm:col-span-2">{message}</Alert>}
        <button className="btn btn-primary btn-lg btn-block group sm:col-span-2" type="submit" disabled={submitting}>
          {submitting ? <><Spinner /> Saving…</> : (
            <>Save & Continue <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>
          )}
        </button>
      </form>
    </div>
  )
}
