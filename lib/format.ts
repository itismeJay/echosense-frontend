import { plainLabel } from "./labels.ts";
import type { AlertLanguage, AlertSeverity } from "./types";

export function formatConfidence(n: number): string {
  return `${Math.round(n * 100)}%`;
}

type DateInput = string | number | Date | null | undefined;

type ParsedDate =
  | { date: Date; fallback: null }
  | { date: null; fallback: "Time unavailable" | "Invalid timestamp" };

export interface DateFormatContext {
  recordId?: string | number;
  field?: string;
}

const reportedDateErrors = new Set<string>();

function reportDateError(
  formatter: string,
  value: DateInput,
  reason: "missing" | "invalid",
  context?: DateFormatContext
) {
  if (process.env.NODE_ENV === "production") return;

  const printableValue =
    value instanceof Date ? value.toString() : String(value);
  const key = `${formatter}:${reason}:${context?.recordId ?? ""}:${printableValue}`;
  if (reportedDateErrors.has(key)) return;
  reportedDateErrors.add(key);

  console.warn(
    `[EchoSense] ${formatter} received ${
      reason === "invalid" ? "an invalid" : "a missing"
    } date value. Check the API timestamp field and backend data.`,
    {
      value,
      recordId: context?.recordId,
      field: context?.field,
    }
  );
}

function parseDateInput(
  value: DateInput,
  formatter: string,
  context?: DateFormatContext
): ParsedDate {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  ) {
    reportDateError(formatter, value, "missing", context);
    return { date: null, fallback: "Time unavailable" };
  }

  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : typeof value === "number"
        ? new Date(value)
        : new Date(value);

  if (Number.isNaN(date.getTime())) {
    reportDateError(formatter, value, "invalid", context);
    return { date: null, fallback: "Invalid timestamp" };
  }

  return { date, fallback: null };
}

export function formatTimestamp(
  value: DateInput,
  context?: DateFormatContext
): string {
  const parsed = parseDateInput(value, "formatTimestamp", context);
  if (!parsed.date) return parsed.fallback;

  return formatDateTime(parsed.date);
}

/** "Dec 5, 2026, 10:42 AM": the one date-and-time format on screen. */
export function formatDateTime(value: DateInput): string {
  const parsed = parseDateInput(value, "formatDateTime");
  if (!parsed.date) return parsed.fallback;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(parsed.date);
}

export function formatTime(value: DateInput): string {
  const parsed = parseDateInput(value, "formatTime");
  if (!parsed.date) return parsed.fallback;

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(parsed.date);
}

export function formatDate(value: DateInput): string {
  const parsed = parseDateInput(value, "formatDate");
  if (!parsed.date) return parsed.fallback;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed.date);
}

export function formatRelative(value: DateInput): string {
  const parsed = parseDateInput(value, "formatRelative");
  if (!parsed.date) return parsed.fallback;

  const diff = Date.now() - parsed.date.getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatUptime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Severity tag colors from the design tokens: High red, Medium amber, Low green. */
export function severityColor(s: AlertSeverity): string {
  if (s === "high") return "bg-sev-high-bg text-sev-high border-sev-high/40";
  if (s === "medium") return "bg-sev-medium-bg text-sev-medium border-sev-medium/40";
  if (s === "low") return "bg-sev-low-bg text-sev-low border-sev-low/40";
  return "bg-surface text-muted border-line";
}

/** "Today, 8:15 AM", "Yesterday, 8:15 AM", else "Oct 26, 2026, 8:15 AM". */
export function formatWhen(value: DateInput, now: Date = new Date()): string {
  const parsed = parseDateInput(value, "formatWhen");
  if (!parsed.date) return parsed.fallback;
  const time = formatTime(parsed.date);
  const day = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  if (day(parsed.date) === day(now)) return `Today, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day(parsed.date) === day(yesterday)) return `Yesterday, ${time}`;
  return formatDateTime(parsed.date);
}

export function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Badge classes per emotion, from the theme tokens: angry red; aggressive, distressed and
// upset amber; neutral and unknown grey. The emotion word is always shown with the color.
export function emotionBadgeColor(emotion?: string): string {
  switch ((emotion ?? "").toLowerCase()) {
    case "angry":
      return "bg-sev-high-bg text-sev-high border-sev-high/40";
    case "aggressive":
    case "distressed":
    case "upset":
      return "bg-sev-medium-bg text-sev-medium border-sev-medium/40";
    case "neutral":
      return "bg-surface text-ink border-line-strong";
    default: // unknown / silent / missing
      return "bg-surface text-muted border-line";
  }
}

export type BullyingCategory = "academic_shaming" | "appearance_shaming" | "body_shaming" | "emotional_taunting" | "threat";

export const CATEGORY_LABELS: Record<string, string> = {
  academic_shaming:   "Academic",
  appearance_shaming: "Appearance",
  body_shaming:       "Body",
  emotional_taunting: "Emotional",
  threat:             "Threat",
};

export const CATEGORY_COLORS: Record<string, string> = {
  academic_shaming:   "bg-surface text-ink border-line-strong",
  appearance_shaming: "bg-surface text-ink border-line-strong",
  body_shaming:       "bg-surface text-ink border-line-strong",
  emotional_taunting: "bg-surface text-ink border-line-strong",
  threat:             "bg-sev-high-bg text-sev-high border-sev-high/40",
};

export function durationGateLabel(gate?: string | null): string {
  switch (gate) {
    case "threat":   return "Immediate concern";
    case "hard":     return "High-priority term";
    case "repeated": return "Repeated phrase";
    case "medium":   return "Multiple terms";
    case "soft":     return "Possible pattern";
    default:         return plainLabel(gate);
  }
}

export function categoryBadgeColor(cat: string): string {
  return CATEGORY_COLORS[cat] ?? "bg-surface text-ink border-line-strong";
}

export function categoryLabel(cat: string): string {
  return CATEGORY_LABELS[cat] ?? cat.replace(/_/g, " ");
}

export function languageLabel(lang?: AlertLanguage | null): string {
  switch (lang) {
    case "fil": return "Filipino";
    case "ceb": return "Bisaya/Cebuano";
    case "en": return "English";
    case "mixed": return "Mixed language";
    case "unknown":
    case null:
    case undefined:
      return "Language unavailable";
  }
}

export function formatLanguageConfidence(
  confidence?: number | null
): string | null {
  if (
    typeof confidence !== "number" ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    return null;
  }
  return formatConfidence(confidence);
}

export function csvEscape(field: string): string {
  const raw = String(field);
  const str = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
