"use client";

// C2: the counselor's and admin's home page, the whole school at a glance.

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight, DoorOpen, MessageSquareText } from "lucide-react";
import { EmptyState, LoadingRows, Page, Panel } from "@/components/ui";
import { getNotificationWarnings, getRoomRisk, getTopWords } from "@/lib/api";
import { accessRoleOf } from "@/lib/access";
import { useAlerts } from "@/lib/AlertsProvider";
import { useCurrentUser } from "@/lib/auth";
import { rangeFor, rangeQuery, rankRooms, sumLevelTotals, warningText, type DateRange, type RoomRisk } from "@/lib/dashboard";
import { useSchoolScope } from "@/lib/school-scope";
import { NO_ALERTS_IN_PERIOD, NeedsActionList, SectionError, openActionRooms, useNeedsAction } from "./RoomDashboard";
import { DashboardHeader } from "./TeacherDashboard";
import { DevicesOnline, LevelTotals, RiskBadge, TopWords } from "./parts";
import { useLoad } from "./useLoad";

const TOP_WORDS_LIMIT = 10;

function RoomCard({ room }: { room: RoomRisk }) {
  return (
    <li>
      <Link
        href={`/overview/room/${room.classroom_id}`}
        className="group flex h-full flex-col gap-3 rounded-panel border border-line bg-bg p-4 hover:border-line-strong hover:bg-surface"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 truncate text-body-lg font-semibold text-ink group-hover:underline">{room.classroom_name}</p>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
        </div>
        <RiskBadge room={room} showReason={false} />
        <div className="flex items-end justify-between gap-3">
          <p className="text-body text-muted">
            Score <span className="num text-title font-semibold text-ink">{room.score}</span>
          </p>
          <p className="num text-small">
            <span className="text-sev-high">High {room.high}</span>
            <span className="text-muted"> · </span>
            <span className="text-sev-medium">Med {room.medium}</span>
            <span className="text-muted"> · </span>
            <span className="text-sev-low">Low {room.low}</span>
          </p>
        </div>
        <p className={`text-small ${room.action_needed > 0 ? "font-medium text-sev-high" : "text-muted"}`}>
          {room.action_needed === 0 ? "None need action" : `${room.action_needed} need action`}
        </p>
      </Link>
    </li>
  );
}

export default function SchoolDashboard() {
  const user = useCurrentUser();
  const scope = useSchoolScope();
  const { alerts } = useAlerts();
  const isAdmin = ["admin", "super_admin"].includes(accessRoleOf(user) ?? "");
  const schoolName = scope?.name ?? alerts.find((a) => a.school_name)?.school_name ?? "Your school";

  const [range, setRange] = useState<DateRange>(() => rangeFor("this_week"));
  const query = rangeQuery(range);
  const risk = useLoad(`school-risk:${query}`, () => getRoomRisk(query));
  const words = useLoad(`school-words:${query}`, () => getTopWords(query));
  // The backend lists notification warnings for admins only.
  const warnings = useLoad(isAdmin ? "warnings" : null, () => getNotificationWarnings());
  const needsAction = useNeedsAction("school-action");

  const rooms = rankRooms(openActionRooms(risk.data?.rooms ?? [], needsAction));
  const totals = risk.data ? sumLevelTotals(rooms) : null;

  return (
    <Page>
      <DashboardHeader title={`${schoolName}: whole school`} range={range} onRange={setRange}>
        <DevicesOnline />
      </DashboardHeader>

      <div className="space-y-6">
        <NeedsActionList alerts={needsAction.alerts} title="Needs action across the school" onHandled={needsAction.onHandled} />

        {risk.errorStatus !== null ? (
          <SectionError status={risk.errorStatus} onRetry={risk.reload} />
        ) : (
          <LevelTotals totals={totals} loading={risk.loading} />
        )}

        {(warnings.data ?? []).length > 0 && (
          <section
            aria-labelledby="warnings-title"
            className="rounded-panel border border-sev-medium/40 bg-sev-medium-bg px-4 py-3"
          >
            <h2 id="warnings-title" className="flex items-center gap-2 text-body-lg font-semibold text-sev-medium">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              Some alerts won&apos;t reach anyone
            </h2>
            <ul className="mt-1 list-disc space-y-0.5 pl-7 text-body text-ink">
              {(warnings.data ?? []).map((warning) => (
                <li key={`${warning.type}:${warning.classroom_id ?? ""}:${warning.message}`}>{warningText(warning)}</li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="rooms-title">
          <h2 id="rooms-title" className="mb-3 text-title font-semibold text-ink">
            Rooms by risk
          </h2>
          {risk.errorStatus !== null ? null : risk.loading ? (
            <div className="rounded-panel border border-line">
              <LoadingRows rows={2} label="Loading rooms" />
            </div>
          ) : rooms.length === 0 ? (
            <div className="rounded-panel border border-line">
              <EmptyState title="No classrooms yet" icon={DoorOpen}>
                Add classrooms on the Classrooms page. Each one shows up here with its risk level.
              </EmptyState>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                <RoomCard key={room.classroom_id} room={room} />
              ))}
            </ul>
          )}
        </section>

        <Panel title="Words heard most" description="Across the whole school, by level" bodyClassName="">
          {words.errorStatus !== null ? (
            <div className="p-4">
              <SectionError status={words.errorStatus} onRetry={words.reload} />
            </div>
          ) : words.loading ? (
            <LoadingRows rows={3} label="Loading words" />
          ) : (words.data?.words ?? []).length === 0 ? (
            <EmptyState title={NO_ALERTS_IN_PERIOD} icon={MessageSquareText}>
              Words appear here once alerts come in for this period.
            </EmptyState>
          ) : (
            <TopWords words={words.data?.words ?? []} limit={TOP_WORDS_LIMIT} />
          )}
        </Panel>
      </div>
    </Page>
  );
}
