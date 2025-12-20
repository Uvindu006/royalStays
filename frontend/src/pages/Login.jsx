import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'

export default function Login(){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  useEffect(()=>{
    localStorage.removeItem('role')
    localStorage.removeItem('user_id')
    localStorage.removeItem('hotel_id')
  },[])

  const submit = async (e) => {
    e.preventDefault()
    try{
      const { data } = await axios.post('http://localhost:4000/api/auth/login', { email, password })
      localStorage.setItem('role', data.user.role)
      localStorage.setItem('user_id', data.user.user_id)

      if(data.user.role==='owner') {
        try {
          const check = await axios.get(`http://localhost:4000/api/owner/has-hotel/${data.user.user_id}`)
          if (check.data.hasHotel) {
            localStorage.setItem('hotel_id', check.data.hotel_id)
            window.location.href = '/owner'
          } else {
            window.location.href = '/owner/hotel-details'
          }
        } catch {
          window.location.href = '/owner'
        }
      }
      else if(data.user.role==='worker') window.location.href = '/worker'
      else window.location.href = '/customer'
    }catch(err){
      setMessage(err.response?.data?.error || 'Login failed')
    }
  }

  return (
    <div className="min-h-screen bg-sky-50 flex items-center justify-center px-4">

      {/* Modal Card */}
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">

        {/* Left Section */}
        <div className="p-8 md:p-10">
          <h1 className="text-3xl font-semibold text-[#55311c]">Welcome!</h1>
          <p className="text-sm text-gray-500 mt-2 mb-8">
            Sign in to manage your RoyalStays account.
          </p>

          <form onSubmit={submit} className="space-y-5">

            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Email
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={email}
                onChange={e=>setEmail(e.target.value)}
              />
            </div>

            <div className="border rounded-md px-3 py-2 focus-within:border-[#8c7569]">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#8c7569]">
                Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                className="w-full outline-none text-sm pt-1 bg-transparent"
                value={password}
                onChange={e=>setPassword(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 hover:underline cursor-pointer">
                Forgot your password?
              </span>
              <button
                type="submit"
                className="bg-[#8c7569] hover:bg-[#55311c] transition text-white px-6 py-2 rounded-md text-sm font-medium"
              >
                Login
              </button>
            </div>

            {message && (
              <p className="mt-3 rounded-md border border-yellow-600 bg-yellow-100 px-3 py-2 text-sm text-yellow-800">
                {message}
              </p>
            )}
          </form>

          <p className="text-sm text-center text-gray-600 mt-8">
            Don't have an account?
            <Link to="/register" className="ml-1 text-[#8c7569] hover:underline">
              Create one
            </Link>
          </p>
        </div>

        {/* Right Image Section (UNCHANGED ✅) */}
        <div className="hidden md:block">
          <img
            src="https://images.unsplash.com/photo-1512486130939-2c4f79935e4f"
            alt="Hotel"
            className="w-full h-full object-cover"
          />
        </div>

      </div>
    </div>
  )
}
