import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Register(){
  const [role, setRole] = useState('owner')
  const [full_name, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    try{
      const { data } = await axios.post('http://localhost:4000/api/auth/register', { full_name, email, password, role })
      await setUser(data.user, data.token)
      if(role==='owner') navigate('/owner/hotel-details', { replace: true })
      else if(role==='worker') navigate('/worker', { replace: true })
      else navigate('/customer', { replace: true })
    }catch(err){
      setMessage(err.response?.data?.error || err.message)
    }
  }

  return (
    <div className="min-h-screen bg-sky-50 flex items-center justify-center px-4">

      {/* Modal Card */}
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">

        {/* ✅ LEFT IMAGE SECTION */}
        <div className="hidden md:block">
          <img
            src="https://images.unsplash.com/photo-1512486130939-2c4f79935e4f"
            alt="Hotel"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Right Form Section */}
        <div className="p-8 md:p-10">
          <h1 className="text-3xl font-semibold text-[#55311c]">Create Account</h1>
          <p className="text-sm text-gray-500 mt-2 mb-8">
            Join RoyalStays and start your journey.
          </p>

          <form onSubmit={submit} className="space-y-5">

            {/* Role */}
            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Role
              </label>
              <select
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={role}
                onChange={e=>setRole(e.target.value)}
              >
                <option value="owner">Owner</option>
                <option value="worker">Worker</option>
                <option value="customer">Customer</option>
              </select>
            </div>

            {/* Full Name */}
            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Full Name
              </label>
              <input
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={full_name}
                onChange={e=>setFullName(e.target.value)}
              />
            </div>

            {/* Email */}
            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Email
              </label>
              <input
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={email}
                onChange={e=>setEmail(e.target.value)}
              />
            </div>

            {/* Password */}
            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Password
              </label>
              <input
                type="password"
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={password}
                onChange={e=>setPassword(e.target.value)}
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full bg-[#8c7569] hover:bg-[#55311c] transition text-white px-6 py-2 rounded-md text-sm font-medium"
            >
              Sign Up
            </button>

            {/* Error Message */}
            {message && (
              <p className="mt-3 rounded-md border border-yellow-600 bg-yellow-100 px-3 py-2 text-sm text-yellow-800">
                {message}
              </p>
            )}
          </form>
        </div>

      </div>
    </div>
  )
}
