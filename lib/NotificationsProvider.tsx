"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { NotificationToast } from "@/components/notifications/parts";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  setNotificationRead,
} from "./api";
import { API_URL } from "./config";
import { useAlerts } from "./AlertsProvider";
import {
  notificationHref,
  notificationKind,
  parseNotification,
  parseUnreadCount,
  type AppNotification,
} from "./notification-feed";
import { AUTH_COOKIE, clearSessionCookies, handleForbiddenResponse } from "./session";

const LATEST_LIMIT = 10;
const MAX_RETRY_MS = 30_000;

interface NotificationsContextValue {
  unread: number;
  latest: AppNotification[] | null;
  connected: boolean;
  /** Bumps on every live change, so the Notifications page can reload its list. */
  version: number;
  refresh: () => Promise<void>;
  markRead: (item: AppNotification, isRead: boolean) => Promise<boolean>;
  markAllRead: () => Promise<void>;
  open: (item: AppNotification) => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

class FatalStreamError extends Error {}

function sessionToken(): string | null {
  const row = document.cookie.split("; ").find((part) => part.startsWith(`${AUTH_COOKIE}=`));
  return row ? row.slice(AUTH_COOKIE.length + 1) || null : null;
}

/** One live notification stream per signed-in tab: bell badge, dropdown, toasts. */
export default function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [latest, setLatest] = useState<AppNotification[] | null>(null);
  const [connected, setConnected] = useState(false);
  const [version, setVersion] = useState(0);
  const openRef = useRef<(item: AppNotification) => void>(() => undefined);
  const { applyAlertEvent } = useAlerts();
  const applyAlertEventRef = useRef(applyAlertEvent);

  const refresh = useCallback(async () => {
    try {
      const page = await getNotifications({ limit: LATEST_LIMIT, offset: 0 });
      setLatest(page.items);
      setUnread(page.unread_count);
    } catch {
      setLatest((current) => current ?? []);
      try {
        setUnread(await getUnreadNotificationCount());
      } catch {
        // offline: keep the last known count
      }
    }
  }, []);

  const patchLocal = useCallback((id: string, isRead: boolean) => {
    setLatest((current) => current?.map((item) => (item.id === id ? { ...item, is_read: isRead } : item)) ?? null);
  }, []);

  const markRead = useCallback(
    async (item: AppNotification, isRead: boolean) => {
      if (item.is_read !== isRead) setUnread((count) => Math.max(0, count + (isRead ? -1 : 1)));
      patchLocal(item.id, isRead);
      try {
        await setNotificationRead(item.id, isRead);
        setVersion((v) => v + 1);
        return true;
      } catch {
        patchLocal(item.id, item.is_read);
        if (item.is_read !== isRead) setUnread((count) => Math.max(0, count + (isRead ? 1 : -1)));
        toast.error("That change wasn't saved. Try again.");
        return false;
      }
    },
    [patchLocal]
  );

  const markAllRead = useCallback(async () => {
    const before = { latest, unread };
    setLatest((current) => current?.map((item) => ({ ...item, is_read: true })) ?? null);
    setUnread(0);
    try {
      await markAllNotificationsRead();
      setVersion((v) => v + 1);
    } catch {
      setLatest(before.latest);
      setUnread(before.unread);
      toast.error("Notifications weren't marked as read. Try again.");
    }
  }, [latest, unread]);

  const open = useCallback(
    (item: AppNotification) => {
      if (!item.is_read) void markRead(item, true);
      const href = notificationHref(item, window.location.origin);
      router.push(href ?? "/notifications");
    },
    [markRead, router]
  );

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    applyAlertEventRef.current = applyAlertEvent;
  }, [applyAlertEvent]);

  // Initial load, and a fresh count whenever the tab comes back into view.
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // The live stream: reconnects with backoff, and stops for good on 401/403.
  useEffect(() => {
    const token = sessionToken();
    if (!token) return;
    const controller = new AbortController();
    let attempt = 0;

    const showToast = (item: AppNotification) => {
      const urgent = notificationKind(item) === "urgent";
      toast.custom(
        (t) => (
          <NotificationToast
            t={t}
            item={item}
            onOpen={() => {
              toast.dismiss(t.id);
              openRef.current(item);
            }}
            onDismiss={() => toast.dismiss(t.id)}
          />
        ),
        { id: `notification-${item.id}`, duration: urgent ? 15_000 : 7_000, position: "top-right" }
      );
    };

    void fetchEventSource(`${API_URL}/notifications/stream`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
      signal: controller.signal,
      openWhenHidden: true,
      async onopen(response) {
        if (response.ok && response.headers.get("content-type")?.includes("text/event-stream")) {
          attempt = 0;
          setConnected(true);
          // Anything that arrived while disconnected.
          void refresh();
          return;
        }
        if (response.status === 401) {
          clearSessionCookies();
          window.location.href = "/login";
          throw new FatalStreamError("signed out");
        }
        if (response.status === 403) {
          let detail: unknown;
          try {
            detail = ((await response.json()) as { detail?: unknown }).detail;
          } catch {
            detail = undefined;
          }
          handleForbiddenResponse(detail);
          throw new FatalStreamError("forbidden");
        }
        throw new Error(`notification stream: HTTP ${response.status}`);
      },
      onmessage(event) {
        let data: unknown;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        if (event.event === "alert.updated") {
          applyAlertEventRef.current(data);
        } else if (event.event === "unread_count") {
          setUnread(parseUnreadCount(data));
        } else if (event.event === "notification") {
          const item = parseNotification(data);
          if (!item) return;
          setLatest((current) => [item, ...(current ?? []).filter((n) => n.id !== item.id)].slice(0, LATEST_LIMIT));
          // The unread_count event that follows is authoritative; this keeps the badge instant.
          if (!item.is_read) setUnread((count) => count + 1);
          setVersion((v) => v + 1);
          showToast(item);
        }
      },
      onclose() {
        setConnected(false);
        throw new Error("notification stream closed");
      },
      onerror(error) {
        setConnected(false);
        if (error instanceof FatalStreamError) throw error;
        attempt += 1;
        return Math.min(MAX_RETRY_MS, 1000 * 2 ** Math.min(attempt, 5)) + Math.floor(Math.random() * 500);
      },
    }).catch(() => setConnected(false));

    return () => controller.abort();
  }, [refresh]);

  const value = useMemo(
    () => ({ unread, latest, connected, version, refresh, markRead, markAllRead, open }),
    [unread, latest, connected, version, refresh, markRead, markAllRead, open]
  );
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error("useNotifications must be used inside NotificationsProvider");
  return value;
}
