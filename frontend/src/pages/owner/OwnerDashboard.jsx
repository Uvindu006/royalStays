import { useState } from "react";
import Food from "./sections/Food.jsx";
import Rooms from "./sections/Rooms.jsx";
import Staff from "./sections/Staff.jsx";
import Vacancies from "./sections/Vacancies.jsx";
import { Utensils, BedDouble, Users, Briefcase } from "lucide-react";
import { DashboardShell } from "../../ui/index.jsx";

const tabs = [
  { value: "food", label: "Food", icon: Utensils },
  { value: "rooms", label: "Rooms", icon: BedDouble },
  { value: "staff", label: "Staff", icon: Users },
  { value: "vacancies", label: "Vacancies", icon: Briefcase },
];

export default function OwnerDashboard() {
  const [tab, setTab] = useState("food");

  return (
    <DashboardShell
      eyebrow="Owner Panel"
      title="Manage your hotel"
      description="Menu, rooms, staff and hiring, all in one place."
      tabs={tabs}
      tab={tab}
      onTabChange={setTab}
    >
      {tab === "food" && <Food />}
      {tab === "rooms" && <Rooms />}
      {tab === "staff" && <Staff />}
      {tab === "vacancies" && <Vacancies />}
    </DashboardShell>
  );
}
