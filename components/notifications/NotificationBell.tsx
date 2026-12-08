"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { badgeLabel } from "@/lib/notification-feed";
import { useNotifications } from "@/lib/NotificationsProvider";
import { NotificationSummary } from "./parts";

/** Top-bar bell: live unread badge and the latest 10 notifications. */
export default function NotificationBell({ className }: { className: string }) {
  const { unread, latest, markAllRead, open: openItem, refresh } = useNotifications();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const badge = badgeLabel(unread);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) void refresh();
    setOpen((value) => !value);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className={`relative ${className}`}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {badge && (
          <span
            aria-hidden="true"
            className="num absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold leading-none text-danger-ink ring-2 ring-bg"
          >
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="animate-pop-in fixed inset-x-2 top-14 z-50 mt-1 flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-panel border border-line bg-bg text-ink shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
            <h2 className="text-body font-semibold">
              Notifications
              {unread > 0 && <span className="num ml-2 text-small font-normal text-muted">{unread} unread</span>}
            </h2>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={unread === 0}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-small font-medium text-link hover:underline disabled:text-muted disabled:no-underline"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Mark all as read
            </button>
          </div>

          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {latest === null ? (
              <li className="px-4 py-6 text-body text-muted">Loading…</li>
            ) : latest.length === 0 ? (
              <li className="px-4 py-8 text-center">
                <p className="text-body font-medium text-ink">You&apos;re all caught up</p>
                <p className="mt-1 text-small text-muted">New alerts for your rooms show up here as they happen.</p>
              </li>
            ) : (
              latest.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openItem(item);
                    }}
                    className={`flex w-full px-4 py-3 text-left hover:bg-surface ${item.is_read ? "" : "bg-surface/60"}`}
                  >
                    <NotificationSummary item={item} />
                  </button>
                </li>
              ))
            )}
          </ul>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center justify-center border-t border-line text-body font-medium text-link hover:bg-surface"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
}
