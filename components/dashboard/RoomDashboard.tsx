"use client";

// One classroom's dashboard (C1): the teacher's home page, and what a counselor or admin
// sees after opening a room from the school dashboard.

import { useState } from "react";
import Link from "next/link";
import { BellRing, MessageSquareText } from "lucide-react";
import AlertInbox from "@/components/AlertInbox";
import { EmptyState, ErrorState, LoadingRows, Panel } from "@/components/ui";
import { getAlerts, getRoomRisk, getTopWords } from "@/lib/api";
import {
  alertListBounds,
  dashboardErrorMessage,
  rangeQuery,
  showActionBanner,
  sumLevelTotals,
  withOpenActionCounts,
  type DateRange,
  type RoomRisk,
} from "@/lib/dashboard";
import type { Alert } from "@/lib/types";
import { LevelTotals, RiskBadge, TakeActionBanner, TopWords } from "./parts";
import { useLoad } from "./useLoad";

export const NO_ALERTS_IN_PERIOD = "No alerts in this period";
const LATEST_LIMIT = 10;
const TOP_WORDS_LIMIT = 5;

export function SectionError({ status, onRetry }: { status: number | null; onRetry: () => void }) {
  const message = dashboardErrorMessage(status ?? 0);
  const denied = status === 403 || status === 404;
  return (
    <ErrorState title={message.title} onRetry={denied ? undefined : onRetry}>
      {message.body}
    </ErrorState>
  );
}

/** Open serious alerts with a Take action banner each. Hidden when there are none. */
export function NeedsActionList({
  alerts,
  title,
  onHandled,
}: {
  alerts: Alert[];
  title: string;
  onHandled: (updated: Alert) => void;
}) {
  const open = alerts.filter(showActionBanner);
  if (open.length === 0) return null;
  return (
    <section aria-labelledby="needs-action-title" className="space-y-2">
      <h2 id="needs-action-title" className="text-title font-semibold text-ink">
        {title} <span className="num text-sev-high">({open.length})</span>
      </h2>
      {open.map((alert) => (
        <TakeActionBanner key={alert.id} alert={alert} onHandled={onHandled} />
      ))}
    </section>
  );
}

export function useNeedsAction(key: string, classroomId?: string) {
  const load = useLoad(key, () =>
    getAlerts({ action_needed: true, status: "active", limit: 50, ...(classroomId ? { classroom_id: classroomId } : {}) })
  );
  // Handled alerts disappear right away, before the next refresh.
  const [handled, setHandled] = useState<Set<number>>(new Set());
  const alerts = (load.data ?? []).filter((alert) => !handled.has(alert.id));
  const onHandled = (updated: Alert) => {
    if (!showActionBanner(updated)) setHandled((current) => new Set(current).add(updated.id));
  };
  return { alerts, onHandled, loaded: load.data != null };
}

/** Rooms counted against the open Needs action list once it has loaded. */
export function openActionRooms<T extends RoomRisk>(rooms: readonly T[], needsAction: { alerts: Alert[]; loaded: boolean }): T[] {
  return needsAction.loaded ? withOpenActionCounts(rooms, needsAction.alerts) : [...rooms];
}

export default function RoomDashboard({ classroomId, range }: { classroomId: string; range: DateRange }) {
  const query = rangeQuery(range, classroomId);
  const risk = useLoad(`risk:${query}`, () => getRoomRisk(query));
  const needsAction = useNeedsAction(`action:${classroomId}`, classroomId);
  const latest = useLoad(`latest:${query}`, () =>
    getAlerts({ classroom_id: classroomId, limit: LATEST_LIMIT, ...alertListBounds(range) })
  );
  const words = useLoad(`words:${query}`, () => getTopWords(query));

  const room = openActionRooms(risk.data?.rooms ?? [], needsAction).find((r) => r.classroom_id === classroomId) ?? null;
  const totals = room ? sumLevelTotals([room]) : null;

  if (risk.errorStatus === 403 || risk.errorStatus === 404) {
    return <SectionError status={risk.errorStatus} onRetry={risk.reload} />;
  }

  return (
    <div className="space-y-6">
      <NeedsActionList alerts={needsAction.alerts} title="Needs action" onHandled={needsAction.onHandled} />

      <section aria-label="This period" className="space-y-3">
        {risk.errorStatus !== null ? (
          <SectionError status={risk.errorStatus} onRetry={risk.reload} />
        ) : (
          <>
            {room && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-body text-muted">Room status</span>
                <RiskBadge room={room} />
              </div>
            )}
            <LevelTotals totals={totals ?? (risk.loading ? null : sumLevelTotals([]))} loading={risk.loading} />
          </>
        )}
      </section>

      <section aria-labelledby="latest-title">
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 id="latest-title" className="text-title font-semibold text-ink">
            Latest alerts
          </h2>
          <Link href="/alerts/all" className="min-h-11 content-center text-body font-medium text-link underline-offset-4 hover:underline">
            See all alerts
          </Link>
        </div>
        {latest.errorStatus !== null ? (
          <SectionError status={latest.errorStatus} onRetry={latest.reload} />
        ) : latest.loading ? (
          <div className="rounded-panel border border-line">
            <LoadingRows rows={3} label="Loading alerts" />
          </div>
        ) : (latest.data ?? []).length === 0 ? (
          <div className="rounded-panel border border-line">
            <EmptyState title={NO_ALERTS_IN_PERIOD} icon={BellRing}>
              Pick a longer period above to see older alerts. New alerts appear here within a few seconds.
            </EmptyState>
          </div>
        ) : (
          <AlertInbox alerts={latest.data ?? []} mode="all" label="Latest alerts" />
        )}
      </section>

      <Panel title="Words heard most" description="How many alerts each word appeared in, by level" bodyClassName="">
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
  );
}
