"use client";

import TeacherDashboard from "@/components/dashboard/TeacherDashboard";
import SchoolDashboard from "@/components/dashboard/SchoolDashboard";
import { useCurrentUser } from "@/lib/auth";
import { dashboardKindFor } from "@/lib/dashboard";

/** Dashboard: teachers see their classroom; counselors and admins the whole school. */
export default function DashboardPage() {
  const user = useCurrentUser();
  if (!user) return null;
  return dashboardKindFor(user.role) === "room" ? <TeacherDashboard /> : <SchoolDashboard />;
}
