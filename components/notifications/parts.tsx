"use client";

import { AlertTriangle, Bell, Info, UserRound, X } from "lucide-react";
import type { Toast } from "react-hot-toast";
import { formatRelative } from "@/lib/format";
import { notificationKind, type AppNotification } from "@/lib/notification-feed";

const KIND_STYLE = {
  urgent: { icon: AlertTriangle, tile: "bg-sev-high-bg text-sev-high" },
  alert: { icon: Bell, tile: "bg-sev-medium-bg text-sev-medium" },
  account: { icon: UserRound, tile: "bg-surface text-ink" },
  system: { icon: Info, tile: "bg-surface text-muted" },
} as const;

export function NotificationIcon({ type, title }: { type: string; title?: string }) {
  const { icon: Icon, tile } = KIND_STYLE[notificationKind(type, title)];
  return (
    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control ${tile}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** Title, body, time and unread dot: the shared body of a bell row and a page row. */
export function NotificationSummary({ item }: { item: AppNotification }) {
  return (
    <span className="flex min-w-0 flex-1 items-start gap-3">
      <NotificationIcon type={item.type} title={item.title} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className={`min-w-0 flex-1 text-body ${item.is_read ? "text-ink" : "font-semibold text-ink"}`}>
            {item.title}
          </span>
          {!item.is_read && (
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger">
              <span className="sr-only">Unread</span>
            </span>
          )}
        </span>
        {item.body && <span className="mt-0.5 line-clamp-2 block text-small text-muted">{item.body}</span>}
        <span className="mt-1 block text-small text-muted">
          <time dateTime={item.created_at}>{formatRelative(item.created_at)}</time>
        </span>
      </span>
    </span>
  );
}

/** The toast shown when a notification arrives live. Urgent ones are red and stay longer. */
export function NotificationToast({
  t,
  item,
  onOpen,
  onDismiss,
}: {
  t: Toast;
  item: AppNotification;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const urgent = notificationKind(item.type, item.title) === "urgent";
  return (
    <div
      role={urgent ? "alert" : "status"}
      className={`pointer-events-auto flex w-[min(24rem,calc(100vw-2rem))] items-start gap-1 rounded-panel border shadow-pop ${
        t.visible ? "animate-pop-in" : "opacity-0"
      } ${urgent ? "border-sev-high bg-sev-high-bg" : "border-line bg-bg"}`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-panel p-3 text-left"
      >
        <NotificationIcon type={item.type} title={item.title} />
        <span className="min-w-0 flex-1">
          {urgent && <span className="block text-small font-semibold text-sev-high">Urgent</span>}
          <span className="block text-body font-semibold text-ink">{item.title}</span>
          {item.body && <span className="mt-0.5 line-clamp-3 block text-small text-muted">{item.body}</span>}
          <span className="mt-1 block text-small font-medium text-link">Open</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="m-1 flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted hover:text-ink"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
