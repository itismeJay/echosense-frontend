"use client";

// Shared Dashboard pieces: RiskBadge, TakeActionBanner, AcknowledgedBy, LevelTotals,
// TopWords and DateRangePicker. Data mapping lives in lib/dashboard.ts.

import { useState } from "react";
import Link from "next/link";
import { AlertOctagon, AlertTriangle, ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Eye, Info, UserCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Alert } from "@/lib/types";
import { useReviewAlert } from "@/lib/useReviewAlert";
import { useDeviceStatus } from "@/lib/useDeviceStatus";
import { Button, Skeleton } from "@/components/ui";
import {
  RANGE_LABELS,
  acknowledgedText,
  actionBannerText,
  rangeFor,
  riskReason,
  riskStyle,
  showActionBanner,
  trendText,
  trendWords,
  type DateRange,
  type LevelTotals as LevelTotalsData,
  type RangePreset,
  type RoomRisk,
  type WordCount,
} from "@/lib/dashboard";

// ── RiskBadge ──

const RISK_ICON: Record<string, LucideIcon> = { ok: CheckCircle2, watch: Eye, danger: AlertTriangle };
const TREND_ICON: Record<string, LucideIcon> = { up: ArrowUp, down: ArrowDown, same: ArrowRight };

export function RiskBadge({
  room,
  showReason = true,
}: {
  room: Pick<RoomRisk, "level" | "level_label" | "score" | "action_needed"> & { trend?: RoomRisk["trend"] | null };
  showReason?: boolean;
}) {
  const style = riskStyle(room.level, room.level_label);
  const Icon = RISK_ICON[style.tone];
  const Trend = TREND_ICON[room.trend?.direction ?? "same"] ?? ArrowRight;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className={`inline-flex items-center gap-1.5 rounded-tag border px-2 py-1 text-body font-semibold ${style.className}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {style.label}
      </span>
      {showReason && <span className="text-body text-muted">{riskReason(room)}</span>}
      {room.trend && (
        <span className="num inline-flex items-center gap-1 text-small text-muted">
          <Trend className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">{trendWords(room.trend.direction)}, </span>
          {trendText(room.trend)}
        </span>
      )}
    </div>
  );
}

// ── TakeActionBanner ──

export function TakeActionBanner({
  alert,
  onHandled,
  showLink = true,
  showHandle = true,
}: {
  alert: Alert;
  onHandled?: (updated: Alert) => void;
  showLink?: boolean;
  /** Off on the alert page, which has its own Mark handled button. */
  showHandle?: boolean;
}) {
  const { setStatus, pendingId } = useReviewAlert();
  if (!showActionBanner(alert)) return null;
  const handle = async () => {
    const updated = await setStatus(alert, "resolved", { undo: false });
    if (updated) onHandled?.(updated);
  };
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-panel border border-sev-high/50 bg-sev-high-bg px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex min-w-0 items-start gap-2 text-body-lg font-medium text-sev-high">
        <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{actionBannerText(alert)}</span>
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {showLink && (
          <Link href={`/alerts/${alert.id}`} className="min-h-11 content-center px-2 text-body font-medium text-link underline-offset-4 hover:underline">
            Open
          </Link>
        )}
        {showHandle && (
          <Button variant="primary" pending={pendingId === alert.id} onClick={() => void handle()}>
            Mark handled
          </Button>
        )}
      </div>
    </div>
  );
}

// ── AcknowledgedBy ──

export function AcknowledgedBy({ alert, className = "" }: { alert: Pick<Alert, "acknowledged_by" | "acknowledged_at">; className?: string }) {
  const text = acknowledgedText(alert);
  if (!text) return null;
  return (
    <p className={`flex min-w-0 items-center gap-1.5 text-small text-muted ${className}`}>
      <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">{text}</span>
    </p>
  );
}

// ── LevelTotals ──

const LEVEL_TILES = [
  { key: "high", label: "High", icon: AlertOctagon, className: "text-sev-high", bg: "bg-sev-high-bg" },
  { key: "medium", label: "Medium", icon: AlertTriangle, className: "text-sev-medium", bg: "bg-sev-medium-bg" },
  { key: "low", label: "Low", icon: Info, className: "text-sev-low", bg: "bg-sev-low-bg" },
] as const;

export function LevelTotals({ totals, loading = false }: { totals: LevelTotalsData | null; loading?: boolean }) {
  if (loading || !totals) {
    return (
      <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <span className="sr-only">Loading totals</span>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div className="rounded-panel border border-line bg-bg p-4">
        <dt className="text-body text-muted">All alerts</dt>
        <dd className="num mt-1 text-figure font-semibold text-ink">{totals.total}</dd>
        <dd className={`mt-1 text-small ${totals.actionNeeded > 0 ? "font-medium text-sev-high" : "text-muted"}`}>
          {totals.actionNeeded === 0 ? "None need action" : `${totals.actionNeeded} need action`}
        </dd>
      </div>
      {LEVEL_TILES.map(({ key, label, icon: Icon, className, bg }) => (
        <div key={key} className="rounded-panel border border-line bg-bg p-4">
          <dt className={`inline-flex items-center gap-1.5 rounded-tag px-1.5 py-0.5 text-body font-medium ${bg} ${className}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </dt>
          <dd className="num mt-1 text-figure font-semibold text-ink">{totals[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── TopWords ──

export function TopWords({ words, limit }: { words: WordCount[]; limit: number }) {
  const shown = words.slice(0, limit);
  const max = Math.max(1, ...shown.map((w) => w.count));
  return (
    <ol className="divide-y divide-line">
      {shown.map((w, index) => (
        <li key={w.word} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:px-5">
          <span className="num text-small text-muted">{index + 1}</span>
          <div className="min-w-0">
            <p className="truncate text-body-lg font-medium text-ink">“{w.word}”</p>
            <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
              <span className="bg-sev-high" style={{ width: `${(w.high / max) * 100}%` }} />
              <span className="bg-sev-medium" style={{ width: `${(w.medium / max) * 100}%` }} />
              <span className="bg-sev-low" style={{ width: `${(w.low / max) * 100}%` }} />
            </div>
          </div>
          <div className="text-right">
            <p className="num text-body-lg font-semibold text-ink">
              {w.count} <span className="text-small font-normal text-muted">{w.count === 1 ? "time" : "times"}</span>
            </p>
            <p className="num text-small text-muted">
              <span className="text-sev-high">High {w.high}</span> · <span className="text-sev-medium">Med {w.medium}</span> ·{" "}
              <span className="text-sev-low">Low {w.low}</span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ── DateRangePicker ──

const PRESETS: RangePreset[] = ["this_week", "last_7_days", "this_month", "custom"];

export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  const [custom, setCustom] = useState({ from: value.from, to: value.to });
  const pick = (preset: RangePreset) => onChange(rangeFor(preset, new Date(), preset === "custom" ? custom : undefined));
  const setDate = (key: "from" | "to", date: string) => {
    const next = { ...custom, [key]: date };
    setCustom(next);
    if (next.from && next.to) onChange(rangeFor("custom", new Date(), next));
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Period" className="inline-flex flex-wrap rounded-control border border-line-strong bg-bg p-0.5">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={value.preset === preset}
            onClick={() => pick(preset)}
            className={`min-h-9 rounded-[6px] px-3 text-body font-medium ${
              value.preset === preset ? "bg-ink text-bg" : "text-muted hover:text-ink"
            }`}
          >
            {RANGE_LABELS[preset]}
          </button>
        ))}
      </div>
      {value.preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 text-body text-muted">
          <label className="sr-only" htmlFor="range-from">From</label>
          <input
            id="range-from"
            type="date"
            value={custom.from}
            max={custom.to || undefined}
            onChange={(e) => setDate("from", e.target.value)}
            className="min-h-9 rounded-control border border-line-strong bg-bg px-2 text-body text-ink"
          />
          <span aria-hidden="true">to</span>
          <label className="sr-only" htmlFor="range-to">To</label>
          <input
            id="range-to"
            type="date"
            value={custom.to}
            min={custom.from || undefined}
            onChange={(e) => setDate("to", e.target.value)}
            className="min-h-9 rounded-control border border-line-strong bg-bg px-2 text-body text-ink"
          />
        </div>
      )}
    </div>
  );
}

// ── Devices online (each device's own check-in, lib/useDeviceStatus) ──

export function DevicesOnline({ classroomId }: { classroomId?: string }) {
  const { devices } = useDeviceStatus();
  const list = (devices ?? []).filter((d) => d.is_active && (!classroomId || d.classroom_id === classroomId));
  if (list.length === 0) return null;
  const online = list.filter((d) => d.online).length;
  return (
    <p className="mt-1.5 inline-flex items-center gap-2 text-body text-muted">
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${online === list.length ? "bg-ok" : "border-2 border-muted"}`} />
      <span className="num">
        {online} of {list.length} classroom {list.length === 1 ? "device" : "devices"} online
      </span>
    </p>
  );
}
