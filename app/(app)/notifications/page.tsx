"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, CheckCheck, Mail, MailOpen } from "lucide-react";
import { Button, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Pagination } from "@/components/ui";
import { NotificationSummary } from "@/components/notifications/parts";
import { getNotifications } from "@/lib/api";
import type { AppNotification } from "@/lib/notification-feed";
import { useNotifications } from "@/lib/NotificationsProvider";

const PAGE_SIZE = 20;
type Tab = "all" | "unread";

export default function NotificationsPage() {
  const { unread, version, markRead, markAllRead, open } = useNotifications();
  const [tab, setTab] = useState<Tab>("all");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await getNotifications({ unreadOnly: tab === "unread", limit: PAGE_SIZE, offset: page * PAGE_SIZE });
      setItems(result.items);
      setTotal(result.total);
      setError(false);
    } catch {
      setError(true);
    }
  }, [tab, page]);

  // Reload on tab/page changes and whenever a live notification or read change lands.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load, version]);

  const toggleRead = async (item: AppNotification) => {
    const next = !item.is_read;
    setItems((current) => current?.map((n) => (n.id === item.id ? { ...n, is_read: next } : n)) ?? null);
    const saved = await markRead(item, next);
    if (!saved) setItems((current) => current?.map((n) => (n.id === item.id ? item : n)) ?? null);
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setPage(0);
    setItems(null);
  };

  return (
    <Page>
      <PageHeader
        title="Notifications"
        description="Alerts and account messages sent to you. New ones appear here as they happen."
        actions={
          <Button icon={CheckCheck} onClick={() => void markAllRead()} disabled={unread === 0}>
            Mark all as read
          </Button>
        }
      />

      <div role="tablist" aria-label="Show" className="mb-5 flex gap-1 border-b border-line">
        {(["all", "unread"] as const).map((value) => {
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(value)}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-body font-medium ${
                active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {value === "all" ? "All" : "Unread"}
              {value === "unread" && (
                <span className={`num rounded-tag px-1.5 text-small ${active ? "bg-ink text-bg" : "bg-surface text-muted"}`}>
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error ? (
        <ErrorState title="Notifications couldn't be loaded" onRetry={() => void load()}>
          Check the internet connection, then try again.
        </ErrorState>
      ) : items === null ? (
        <div className="rounded-panel border border-line">
          <LoadingRows rows={4} label="Loading notifications" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-panel border border-line">
          <EmptyState title={tab === "unread" ? "No unread notifications" : "No notifications yet"} icon={BellOff}>
            {tab === "unread"
              ? "You're all caught up. Select All to see earlier ones."
              : "When an alert comes in for your rooms, or something changes on your account, it shows up here."}
          </EmptyState>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line">
            {items.map((item) => (
              <li key={item.id} className={`flex items-start gap-2 pr-2 ${item.is_read ? "bg-bg" : "bg-surface"}`}>
                <button
                  type="button"
                  onClick={() => open(item)}
                  className="flex min-w-0 flex-1 px-4 py-3 text-left hover:bg-surface"
                >
                  <NotificationSummary item={item} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleRead(item)}
                  className="mt-1.5 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-small font-medium text-muted hover:bg-bg hover:text-ink"
                  aria-label={item.is_read ? `Mark "${item.title}" as unread` : `Mark "${item.title}" as read`}
                >
                  {item.is_read ? (
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <MailOpen className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{item.is_read ? "Mark unread" : "Mark read"}</span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
        </>
      )}
    </Page>
  );
}
