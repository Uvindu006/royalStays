import { useState } from "react";
import Food from "./sections/Food.jsx";
import Rooms from "./sections/Rooms.jsx";
import Staff from "./sections/Staff.jsx";
import Vacancies from "./sections/Vacancies.jsx";
import { Utensils, BedDouble, Users, Briefcase, LogOut } from "lucide-react";

export default function OwnerDashboard() {
  const [tab, setTab] = useState("food");

  const logout = () => {
    localStorage.clear();
    window.location.replace("/login");
  };

  return (
    <div>
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#f0f9ff] via-[#f0f9ff] to-[#f0f9ff] text-gray-900">
        <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-[#f0f9ff]/70 bg-[#f0f9ff] border-b border-slate-200">
      <div className="text-lg font-bold">🏨 Owner Panel</div>
      <div></div>
      </header>
        {/* ✅ TOP HEADER WITH TABS */}
        <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-[#f0f9ff]/70 bg-[#f0f9ff] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center">
            <nav className="grid grid-cols-4 gap-2 w-full">
              <button onClick={() => setTab("food")} className={`tab-btn w-full justify-center ${tab === "food" ? "tab-active" : ""}`}>
                <Utensils size={18} /> <span className="hidden sm:inline">Food</span>
              </button>
              <button onClick={() => setTab("rooms")} className={`tab-btn w-full justify-center ${tab === "rooms" ? "tab-active" : ""}`}>
                <BedDouble size={18} /> <span className="hidden sm:inline">Rooms</span>
              </button>
              <button onClick={() => setTab("staff")} className={`tab-btn w-full justify-center ${tab === "staff" ? "tab-active" : ""}`}>
                <Users size={18} /> <span className="hidden sm:inline">Staff</span>
              </button>
              <button onClick={() => setTab("vacancies")} className={`tab-btn w-full justify-center ${tab === "vacancies" ? "tab-active" : ""}`}>
                <Briefcase size={18} /> <span className="hidden sm:inline">Vacancies</span>
              </button>
            </nav>
          </div>
        </header>

        {/* ✅ MAIN CONTENT */}
        <main className="max-w-6xl mx-auto px-4 py-6">
          <div className="rounded-2xl border border-slate-200 bg-[#f0f9ff] shadow-lg">
            <div className="p-4">
              {tab === "food" && <Food />}
              {tab === "rooms" && <Rooms />}
              {tab === "staff" && <Staff />}
              {tab === "vacancies" && <Vacancies />}
            </div>
          </div>
        </main>
      </div>

      {/* ✅ CUSTOM BUTTON STYLES FOR TABS */}
      <style>
        {`
          .tab-btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 12px;
            border-radius: 10px;
            background: transparent;
            color: inherit;
            transition: background 0.2s ease, transform 0.08s ease;
          }
          .tab-btn:hover { background: rgba(59, 130, 246, 0.18); }
          .dark .tab-btn:hover { background: rgba(59, 130, 246, 0.25); }
          .tab-active {
            background: linear-gradient(90deg, rgba(59,130,246,0.35), rgba(6,182,212,0.35));
            font-weight: 600;
          }
        `}
      </style>
    </div>
  );
}
