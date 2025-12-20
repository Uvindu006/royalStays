import { Link } from 'react-router-dom'

export default function AuthHome(){
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold">Welcome to RoyalStays</h2>
        <p className="text-[var(--muted)] mt-1">Manage hotels, rooms and orders seamlessly. Choose an option below to get started.</p>
        <div className="flex gap-2 mt-3">
          <Link className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100" to="/login">Login</Link>
          <Link className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm text-white hover:opacity-90 text-center" to="/register">Create an Account</Link>
        </div>
        <div className="mt-4">
          <span className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 text-xs uppercase tracking-wide">Owners</span> create hotel profiles, manage food, rooms, staff and vacancies.
        </div>
        <div className="mt-2">
          <span className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 text-xs uppercase tracking-wide">Workers</span> apply to vacancies, manage availability and payments.
        </div>
        <div className="mt-2">
          <span className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 text-xs uppercase tracking-wide">Customers</span> browse hotels, order food and book rooms.
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-lg font-medium">Quick Links</h3>
        <ul className="mt-2 grid gap-2 list-none p-0 m-0">
          <li><Link className="hover:underline" to="/login">Login</Link></li>
          <li><Link className="hover:underline" to="/register">Register</Link></li>
          <li><Link className="hover:underline" to="/customer">Explore Hotels</Link></li>
        </ul>
      </div>
    </div>
  )
}
