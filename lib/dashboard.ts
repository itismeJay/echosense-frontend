// Pure data mapping for the Dashboard (teacher room view and school view). No React here,
// so tests can import it directly. Every date and time shown uses Asia/Manila.

import type { Alert } from "./types";

export const DASHBOARD_TIME_ZONE = "Asia/Manila";

// ── API shapes (docs/room_risk.md, GET /alerts/analytics/top-words, notification warnings) ──

export type RiskLevel = "normal" | "watch" | "action_needed";
export type TrendDirection = "up" | "down" | "same";

export interface RoomRisk {
  classroom_id: string;
  classroom_name: string;
  school_id?: string | null;
  low: number;
  medium: number;
  high: number;
  total: number;
  action_needed: number;
  acknowledged: number;
  open: number;
  score: number;
  level: RiskLevel;
  level_label: string;
  watch_threshold: number;
  action_threshold: number;
  trend: { previous_score: number; change: number; change_percent: number | null; direction: TrendDirection };
}

export interface RoomRiskResponse {
  from: string;
  to: string;
  timezone?: string;
  rooms: RoomRisk[];
}

export interface WordCount {
  word: string;
  count: number;
  low: number;
  medium: number;
  high: number;
}

export interface TopWordsResponse {
  total_alerts: number;
  total_detections: number;
  words: WordCount[];
}

export interface NotificationWarning {
  type?: string;
  message: string;
  classroom_id?: string | null;
  classroom_name?: string | null;
}

/** One line for the warnings box, e.g. "Classroom 2: nobody will be notified of threats". */
export function warningText(warning: NotificationWarning): string {
  if (warning.type === "classroom_without_high_notifications" && warning.classroom_name) {
    return `${warning.classroom_name}: nobody will be notified of threats`;
  }
  return warning.message;
}

// ── Risk badge ──

export type RiskTone = "ok" | "watch" | "danger";

export interface RiskStyle {
  label: string;
  tone: RiskTone;
  /** Tailwind classes from the design tokens. */
  className: string;
}

const RISK_STYLES: Record<RiskLevel, RiskStyle> = {
  normal: { label: "Normal", tone: "ok", className: "bg-ok-bg text-ok border-ok/40" },
  watch: { label: "Watch", tone: "watch", className: "bg-sev-medium-bg text-sev-medium border-sev-medium/40" },
  action_needed: { label: "Action needed", tone: "danger", className: "bg-sev-high-bg text-sev-high border-sev-high/40" },
};

export function riskStyle(level: string | null | undefined, label?: string | null): RiskStyle {
  const style = RISK_STYLES[(level ?? "") as RiskLevel] ?? RISK_STYLES.normal;
  return label ? { ...style, label } : style;
}

/** Why the room has its level, in plain words. */
export function riskReason(room: Pick<RoomRisk, "level" | "score" | "action_needed">): string {
  if (room.level === "action_needed" && room.action_needed > 0) {
    return room.action_needed === 1 ? "1 serious alert flagged" : `${room.action_needed} serious alerts flagged`;
  }
  return `score ${room.score}`;
}

export function trendArrow(direction: TrendDirection | string | null | undefined): "↑" | "↓" | "→" {
  return direction === "up" ? "↑" : direction === "down" ? "↓" : "→";
}

export function trendText(trend: RoomRisk["trend"] | null | undefined): string {
  if (!trend) return "";
  return `vs last period: ${trend.previous_score}`;
}

export function trendWords(direction: TrendDirection | string | null | undefined): string {
  return direction === "up" ? "Going up" : direction === "down" ? "Going down" : "No change";
}

// ── Level totals ──

export interface LevelTotals {
  low: number;
  medium: number;
  high: number;
  total: number;
  actionNeeded: number;
}

/** School totals are the sum of every room. */
export function sumLevelTotals(rooms: ReadonlyArray<Pick<RoomRisk, "low" | "medium" | "high" | "total" | "action_needed">>): LevelTotals {
  return rooms.reduce<LevelTotals>(
    (sum, room) => ({
      low: sum.low + room.low,
      medium: sum.medium + room.medium,
      high: sum.high + room.high,
      total: sum.total + room.total,
      actionNeeded: sum.actionNeeded + room.action_needed,
    }),
    { low: 0, medium: 0, high: 0, total: 0, actionNeeded: 0 }
  );
}

/** Riskiest first: Action needed, Watch, Normal; higher score first within a level. */
export function rankRooms<T extends Pick<RoomRisk, "level" | "score">>(rooms: readonly T[]): T[] {
  const order: Record<string, number> = { action_needed: 0, watch: 1, normal: 2 };
  return [...rooms].sort((a, b) => (order[a.level] ?? 3) - (order[b.level] ?? 3) || b.score - a.score);
}

// ── Take action banner ──

/** Shown for a serious alert that is still open. A needs_review (uncertain) alert never shows it. */
export function showActionBanner(alert: Pick<Alert, "action_needed" | "needs_review" | "status">): boolean {
  return alert.action_needed === true && alert.needs_review !== true && alert.status === "active";
}

export function actionBannerText(
  alert: Pick<Alert, "action_needed_reason" | "classroom_name" | "location" | "created_at">
): string {
  const reason = alert.action_needed_reason?.trim() || "serious alert";
  const room = alert.classroom_name?.trim() || alert.location || "Classroom";
  return `Take action: ${reason} — ${room}, ${formatManilaDateTime(alert.created_at)}`;
}

/**
 * Rooms with `action_needed` replaced by their count of OPEN action-needed alerts (the same
 * alerts the Needs action list shows), so cards, room status and totals match that list.
 */
export function withOpenActionCounts<T extends Pick<RoomRisk, "classroom_id" | "action_needed">>(
  rooms: readonly T[],
  openAlerts: ReadonlyArray<Pick<Alert, "classroom_id" | "action_needed" | "needs_review" | "status">>
): T[] {
  const counts = new Map<string, number>();
  for (const alert of openAlerts) {
    if (!showActionBanner(alert) || alert.classroom_id == null) continue;
    const key = String(alert.classroom_id);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return rooms.map((room) => ({ ...room, action_needed: counts.get(String(room.classroom_id)) ?? 0 }));
}

// ── Acknowledged by ──

export function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case "staff":
      return "Teacher";
    case "counselor":
      return "Counselor";
    case "admin":
      return "Admin";
    case "super_admin":
      return "EchoSense admin";
    default:
      return "Staff";
  }
}

export function acknowledgedText(alert: Pick<Alert, "acknowledged_by" | "acknowledged_at">): string | null {
  const by = alert.acknowledged_by;
  if (!by?.name) return null;
  const when = alert.acknowledged_at ? ` at ${formatManilaDateTime(alert.acknowledged_at)}` : "";
  return `Acknowledged by ${by.name} (${roleLabel(by.role)})${when}`;
}

// ── Dates (Asia/Manila) ──

export function formatManilaDateTime(value: string | null | undefined): string {
  if (!value) return "time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "time unavailable";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: DASHBOARD_TIME_ZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** YYYY-MM-DD of an instant, in Manila. */
export function manilaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export type RangePreset = "this_week" | "last_7_days" | "this_month" | "custom";

export interface DateRange {
  preset: RangePreset;
  /** Inclusive YYYY-MM-DD dates in Manila. */
  from: string;
  to: string;
}

export const RANGE_LABELS: Record<RangePreset, string> = {
  this_week: "This week",
  last_7_days: "Last 7 days",
  this_month: "This month",
  custom: "Custom",
};

/** This week starts on Monday. Custom keeps the given dates (swapped if reversed). */
export function rangeFor(preset: RangePreset, now: Date = new Date(), custom?: { from: string; to: string }): DateRange {
  const today = manilaDateKey(now);
  if (preset === "custom" && custom?.from && custom?.to) {
    const [from, to] = custom.from <= custom.to ? [custom.from, custom.to] : [custom.to, custom.from];
    return { preset, from, to };
  }
  if (preset === "last_7_days") return { preset, from: addDays(today, -6), to: today };
  if (preset === "this_month") return { preset, from: `${today.slice(0, 8)}01`, to: today };
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const sinceMonday = (weekday + 6) % 7;
  return { preset: preset === "custom" ? "this_week" : preset, from: addDays(today, -sinceMonday), to: today };
}

/** For GET /alerts/: date_from inclusive, date_to exclusive (midnight after `to`, Manila). */
export function alertListBounds(range: Pick<DateRange, "from" | "to">): { date_from: string; date_to: string } {
  return { date_from: `${range.from}T00:00:00+08:00`, date_to: `${addDays(range.to, 1)}T00:00:00+08:00` };
}

/** Query string for the analytics endpoints. */
export function rangeQuery(range: Pick<DateRange, "from" | "to">, classroomId?: string | null): string {
  const query = new URLSearchParams({ from: range.from, to: range.to });
  if (classroomId) query.set("classroom_id", classroomId);
  return query.toString();
}

// ── Which dashboard ──

export type DashboardKind = "room" | "school";

/** Teachers get their classroom; counselors and admins get the whole school. */
export function dashboardKindFor(role: string | null | undefined): DashboardKind {
  return role === "staff" ? "room" : "school";
}

/** A friendly line for a failed dashboard call. */
export function dashboardErrorMessage(status: number | undefined): { title: string; body: string } {
  if (status === 403 || status === 404) {
    return {
      title: "This classroom isn't available to you",
      body: "You can only see the classrooms you are assigned to. Ask your school administrator if this looks wrong.",
    };
  }
  return {
    title: "EchoSense can't load this right now",
    body: "Check the internet connection, then try again.",
  };
}
