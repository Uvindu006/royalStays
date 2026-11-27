import { BedDouble, ShieldCheck, Utensils } from 'lucide-react'
import { Logo } from '../ui/index.jsx'

const highlights = [
  { icon: BedDouble, text: 'Book rooms with live availability' },
  { icon: Utensils, text: 'Order from in-house dining' },
  { icon: ShieldCheck, text: 'Secure sessions for owners, staff and guests' },
]

// Split-screen shell shared by Login and Register
export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-950 lg:block">
        <img
          src="https://images.unsplash.com/photo-1512486130939-2c4f79935e4f?auto=format&fit=crop&w=1600&q=80"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70 animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/60 to-brand-900/20" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Logo light />
          <div className="max-w-md space-y-6 stagger">
            <h2 className="font-display text-4xl font-bold leading-tight text-white">
              Hospitality, managed <span className="text-gold-300">beautifully.</span>
            </h2>
            <p className="text-base text-white/75">
              One platform for hotel owners, staff and guests: rooms, dining, staffing and payments.
            </p>
            <ul className="space-y-3">
              {highlights.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm text-white/85">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-gold-300 ring-1 ring-white/15 backdrop-blur">
                    <Icon size={16} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/50">© {new Date().getFullYear()} RoyalStays</p>
        </div>
      </aside>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-10 lg:hidden"><Logo /></div>
          {children}
        </div>
      </section>
    </div>
  )
}
