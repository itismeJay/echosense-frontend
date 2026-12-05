// C5 reports (backend docs/reports.md): GET /reports/summary and /reports/export.
// Pure, so node --test covers it. Dates are Asia/Manila calendar days.

import { manilaDateKey, type RoomRisk, type WordCount } from "./dashboard.ts";

export type ReportPeriod = "daily" | "weekly" | "monthly" | "custom";
export type ReportFormat = "pdf" | "xlsx";

export const PERIOD_OPTIONS: ReadonlyArray<{ value: ReportPeriod; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "custom", label: "Custom" },
];

/** What the period picker holds: day "YYYY-MM-DD", week "YYYY-Www", month "YYYY-MM", custom from/to. */
export interface PeriodInput {
  period: ReportPeriod;
  day: string;
  week: string;
  month: string;
  from: string;
  to: string;
}

export interface ReportTotals {
  low: number;
  medium: number;
  high: number;
  total: number;
  action_needed: number;
  acknowledged: number;
  open: number;
  score: number;
  risk_level: RoomRisk["level"];
  risk_level_label: string;
  trend: RoomRisk["trend"] | null;
}

export interface ReportTrendPoint {
  label: string;
  start: string;
  end: string;
  low: number;
  medium: number;
  high: number;
  total: number;
  score: number;
}

export interface ReportSummary {
  title: string;
  summary_line: string;
  audience: "teacher" | "school";
  scope: "room" | "rooms" | "school";
  scope_label: string;
  period: ReportPeriod;
  from: string;
  to: string;
  date_range_label: string;
  timezone: string;
  totals: ReportTotals;
  rooms_by_level: Record<string, number> | null;
  top_words: WordCount[];
  categories: Record<string, number>;
  trend_granularity: "day" | "week" | string;
  trend: ReportTrendPoint[];
  per_room: RoomRisk[] | null;
  review_results?: ReviewResults | null;
  generated_by: string | null;
  generated_at: string | null;
}

export interface ReviewResults {
  confirmed: number;
  false_alert: number;
  joking: number;
  misheard: number;
  not_reviewed: number;
  reviewed: number;
  /** 0-1, null when nothing was reviewed */
  false_alert_rate: number | null;
}

/** "Classroom 2, Nov 30 – Dec 6, 2026": scope capitalised, en dash between the dates. */
export function reportHeading(report: Pick<ReportSummary, "scope_label" | "date_range_label">): string {
  const scope = report.scope_label.trim();
  const range = report.date_range_label.replace(/\s*-\s*/g, (dash) => (/\s/.test(dash) ? " – " : "–"));
  return `${scope.charAt(0).toUpperCase()}${scope.slice(1)}, ${range}`;
}

/** "7 HIGH, 3 MEDIUM, 2 LOW" -> "7 High, 3 Medium, 2 Low". */
export function reportSummaryText(line: string): string {
  return line.replace(/\b(HIGH|MEDIUM|LOW)\b/g, (word) => word.charAt(0) + word.slice(1).toLowerCase());
}

/** "False alert rate: 12%", or a plain note when nothing was reviewed yet. */
export function falseAlertRateText(rate: number | null | undefined): string {
  if (rate == null || !Number.isFinite(rate)) return "Not enough reviews yet";
  return `False alert rate: ${Math.round(rate * 100)}%`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ISO week ("2026-W48") of a YYYY-MM-DD date. */
export function isoWeekOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7)); // Thursday of this week
  const year = date.getUTCFullYear();
  const week = 1 + Math.floor((date.getTime() - Date.UTC(year, 0, 1)) / (7 * 86_400_000));
  return `${year}-W${pad(week)}`;
}

/** Monday ("YYYY-MM-DD") of an ISO week value ("2026-W48"), or null when malformed. */
export function weekStart(week: string): string | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!match) return null;
  const year = Number(match[1]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (Number(match[2]) - 1) * 7);
  return monday.toISOString().slice(0, 10);
}

/** Defaults: today, this week and this month in Manila; custom = the last 7 days. */
export function defaultPeriodInput(now: Date = new Date()): PeriodInput {
  const today = manilaDateKey(now);
  const [y, m, d] = today.split("-").map(Number);
  const weekAgo = new Date(Date.UTC(y, m - 1, d - 6)).toISOString().slice(0, 10);
  return { period: "weekly", day: today, week: isoWeekOf(today), month: today.slice(0, 7), from: weekAgo, to: today };
}

/** A message when the picker can't make a report yet, else null. */
export function periodProblem(input: PeriodInput): string | null {
  if (input.period === "daily" && !input.day) return "Choose a day.";
  if (input.period === "weekly" && !weekStart(input.week)) return "Choose a week.";
  if (input.period === "monthly" && !/^\d{4}-\d{2}$/.test(input.month)) return "Choose a month.";
  if (input.period === "custom") {
    if (!input.from || !input.to) return "Choose both dates.";
    if (input.from > input.to) return "The start date must be on or before the end date.";
  }
  return null;
}

/** Query for /reports/summary and /reports/export. classroomId null = whole school (or all of a teacher's rooms). */
export function reportQuery(input: PeriodInput, classroomId: string | null): string {
  const query = new URLSearchParams({ period: input.period });
  if (input.period === "daily") query.set("from", input.day);
  if (input.period === "weekly") query.set("from", weekStart(input.week) ?? "");
  if (input.period === "monthly") query.set("from", `${input.month}-01`);
  if (input.period === "custom") {
    query.set("from", input.from);
    query.set("to", input.to);
  }
  if (classroomId) query.set("classroom_id", classroomId);
  return query.toString();
}

export function reportExportPath(query: string, format: ReportFormat): string {
  return `/reports/export?${query}&format=${format}`;
}

export interface ScopeOption {
  /** "" = whole school */
  value: string;
  label: string;
}

/** Teachers pick among their own rooms; counselors and admins get Whole school (default) or one room. */
export function scopeOptionsFor(
  role: string | null | undefined,
  rooms: ReadonlyArray<Pick<RoomRisk, "classroom_id" | "classroom_name">>
): ScopeOption[] {
  const roomOptions = [...rooms]
    .sort((a, b) => a.classroom_name.localeCompare(b.classroom_name))
    .map((room) => ({ value: room.classroom_id, label: room.classroom_name }));
  return role === "staff" ? roomOptions : [{ value: "", label: "Whole school" }, ...roomOptions];
}

/** Filename from Content-Disposition, else the server's pattern built from the report. */
export function reportFilename(disposition: string | null, report: Pick<ReportSummary, "scope_label" | "from" | "to"> | null, format: ReportFormat): string {
  const match = disposition && (/filename\*=UTF-8''([^;]+)/i.exec(disposition) ?? /filename="?([^";]+)"?/i.exec(disposition));
  if (match) {
    let name = match[1];
    try {
      name = decodeURIComponent(name);
    } catch {
      // Keep the undecoded value.
    }
    const safe = name.split(/[\\/]/).pop()?.trim();
    if (safe) return safe;
  }
  const slug = (report?.scope_label ?? "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const from = report?.from.slice(0, 10) ?? "";
  const to = report?.to.slice(0, 10) ?? "";
  return `echosense-report-${slug}-${from}-to-${to}.${format}`;
}

/** Category names as plain words ("verbal_abuse" -> "Verbal abuse"). */
export function categoryLabel(name: string): string {
  const words = name.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Other";
}

export function trendHeading(granularity: string): string {
  return granularity === "week" ? "Alerts per week" : granularity === "hour" ? "Alerts per hour" : "Alerts per day";
}

/** Manila date and time for "Generated ..." */
export function formatGenerated(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
