"use client";

// One room's dashboard opened from the school dashboard (counselors and admins).

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Page } from "@/components/ui";
import RoomDashboard from "@/components/dashboard/RoomDashboard";
import { DashboardHeader } from "@/components/dashboard/TeacherDashboard";
import { useLoad } from "@/components/dashboard/useLoad";
import { getRoomRisk } from "@/lib/api";
import { useCurrentUser } from "@/lib/auth";
import { rangeFor, rangeQuery, roleLabel, type DateRange } from "@/lib/dashboard";

export default function RoomViewPage() {
  const { id } = useParams<{ id: string }>();
  const user = useCurrentUser();
  const [range, setRange] = useState<DateRange>(() => rangeFor("this_week"));
  const query = rangeQuery(range, id);
  const risk = useLoad(`risk:${query}`, () => getRoomRisk(query));
  const name = risk.data?.rooms.find((room) => room.classroom_id === id)?.classroom_name ?? "Classroom";
  const viewer = user ? roleLabel(user.role).toLowerCase() : null;

  return (
    <Page>
      <Link
        href="/overview"
        className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-body font-medium text-link underline-offset-4 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Whole school
      </Link>
      <DashboardHeader
        title={viewer && user?.role !== "staff" ? `${name} (viewing as ${viewer})` : name}
        range={range}
        onRange={setRange}
      />
      <RoomDashboard classroomId={id} range={range} />
    </Page>
  );
}
