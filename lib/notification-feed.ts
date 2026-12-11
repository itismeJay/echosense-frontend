// In-app notifications (GET /notifications, SSE /notifications/stream): parsing and
// the small rules the bell, the toast and the Notifications page share.

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  alert_id: number | string | null;
  /** The alert's level ("high" | "medium" | "low"), for alert notifications only. */
  severity: string | null;
  action_needed: boolean;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPage {
  items: AppNotification[];
  total: number;
  unread_count: number;
}

export type NotificationKind = "urgent" | "alert" | "account" | "system";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function parseNotification(value: unknown): AppNotification | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "number" || typeof value.id === "string" ? String(value.id) : "";
  if (!id || typeof value.created_at !== "string") return null;
  const alertId = value.alert_id;
  return {
    id,
    type: text(value.type),
    title: text(value.title) || "Notification",
    body: text(value.body),
    link: typeof value.link === "string" && value.link ? value.link : null,
    alert_id: typeof alertId === "number" || typeof alertId === "string" ? alertId : null,
    severity: typeof value.severity === "string" && value.severity ? value.severity.toLowerCase() : null,
    action_needed: value.action_needed === true,
    is_read: value.is_read === true,
    created_at: value.created_at,
  };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

export function parseNotificationPage(value: unknown): NotificationPage {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new Error("/notifications: expected {items, total, unread_count}");
  }
  const items = value.items.map(parseNotification).filter((item): item is AppNotification => item !== null);
  return { items, total: count(value.total), unread_count: count(value.unread_count) };
}

export function parseUnreadCount(value: unknown): number {
  return isRecord(value) ? count(value.count) : 0;
}

/** Badge text: nothing at 0, "99+" past 99. */
export function badgeLabel(unread: number): string {
  if (unread <= 0) return "";
  return unread > 99 ? "99+" : String(unread);
}

/** High and "Action needed" alerts are urgent, from the row's severity and action_needed. */
export function notificationKind(
  item: Pick<AppNotification, "type" | "severity" | "action_needed">
): NotificationKind {
  if (item.action_needed || item.severity === "high") return "urgent";
  const t = item.type.toLowerCase();
  if (/alert|medium|low|watch|review/.test(t)) return "alert";
  if (/account|password|welcome|email|user_created|signup/.test(t)) return "account";
  return "system";
}

/** signup_pending links: now /people/pending; older notifications still carry /users?tab=pending. */
function currentPath(path: string): string {
  return /^\/(users|people)\?(.*&)?tab=pending(&|#|$)/.test(path) ? "/people/pending" : path;
}

/**
 * Only same-site paths are followed. A full URL to this site (the backend builds links
 * from FRONTEND_URL) becomes its path; anything else falls back to the alert, if any.
 */
export function notificationHref(item: AppNotification, origin?: string): string | null {
  const link = item.link?.trim();
  if (link) {
    if (link.startsWith("/") && !link.startsWith("//")) return currentPath(link);
    try {
      const url = new URL(link);
      if (!origin || url.origin === origin) return currentPath(`${url.pathname}${url.search}${url.hash}`);
    } catch {
      // not a URL: fall through
    }
  }
  return item.alert_id !== null ? `/alerts/${encodeURIComponent(String(item.alert_id))}` : null;
}
