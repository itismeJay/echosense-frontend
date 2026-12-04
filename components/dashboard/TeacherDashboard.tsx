"use client";

// C1: a teacher's home page, the dashboard of the classroom they advise.

import { useState } from "react";
import { DoorOpen } from "lucide-react";
import { EmptyState, LoadingRows, Page, selectClass } from "@/components/ui";
import { getRoomRisk } from "@/lib/api";
import { rangeFor, rangeQuery, type DateRange } from "@/lib/dashboard";
import RoomDashboard, { SectionError } from "./RoomDashboard";
import { DateRangePicker, DevicesOnline } from "./parts";
import { useLoad } from "./useLoad";

export function DashboardHeader({ title, range, onRange, children }: {
  title: string;
  range: DateRange;
  onRange: (range: DateRange) => void;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <p className="text-body text-muted">Dashboard</p>
        <h1 className="mt-1 text-display font-semibold text-ink">{title}</h1>
        {children}
      </div>
      <DateRangePicker value={range} onChange={onRange} />
    </header>
  );
}

export default function TeacherDashboard() {
  const [range, setRange] = useState<DateRange>(() => rangeFor("this_week"));
  const query = rangeQuery(range);
  // The teacher's own rooms (the backend returns only the rooms assigned to them).
  const rooms = useLoad(`rooms:${query}`, () => getRoomRisk(query));
  const [picked, setPicked] = useState<string | null>(null);

  const list = [...(rooms.data?.rooms ?? [])].sort((a, b) => a.classroom_name.localeCompare(b.classroom_name));
  const current = list.find((r) => r.classroom_id === picked) ?? list[0] ?? null;

  return (
    <Page>
      <DashboardHeader
        title={current ? `My classroom: ${current.classroom_name}` : "My classroom"}
        range={range}
        onRange={setRange}
      >
        {current && <DevicesOnline classroomId={current.classroom_id} />}
        {list.length > 1 && (
          <div className="mt-2 max-w-xs">
            <label htmlFor="room-switch" className="sr-only">
              Classroom
            </label>
            <select
              id="room-switch"
              value={current?.classroom_id ?? ""}
              onChange={(e) => setPicked(e.target.value)}
              className={selectClass}
            >
              {list.map((r) => (
                <option key={r.classroom_id} value={r.classroom_id}>
                  {r.classroom_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </DashboardHeader>

      {rooms.errorStatus !== null ? (
        <SectionError status={rooms.errorStatus} onRetry={rooms.reload} />
      ) : rooms.loading && !current ? (
        <div className="rounded-panel border border-line">
          <LoadingRows rows={3} label="Loading your classroom" />
        </div>
      ) : !current ? (
        <div className="rounded-panel border border-line">
          <EmptyState title="You aren't assigned to a classroom yet" icon={DoorOpen}>
            Ask your school administrator to add you as the adviser of your classroom. Its alerts then show up here.
          </EmptyState>
        </div>
      ) : (
        <RoomDashboard classroomId={current.classroom_id} range={range} />
      )}
    </Page>
  );
}
