"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import ConfirmDialog from "@/components/multi-room/ConfirmDialog";
import { ErrorState, Panel, Skeleton } from "@/components/ui";
import { getMyNotificationSettings, updateMyNotificationSettings } from "@/lib/api";
import {
  HIGH_OFF_CONFIRM,
  MY_NOTIFICATION_OPTIONS,
  MY_NOTIFICATIONS_NOTE,
  needsConfirm,
  type MyNotificationSettings,
  type NotifyKey,
} from "@/lib/notification-settings";
import { Switch } from "./shared";

/** The signed-in user's own phone notifications, saved on every switch. */
export default function MyNotifications() {
  const [settings, setSettings] = useState<MyNotificationSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmHighOff, setConfirmHighOff] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setSettings(await getMyNotificationSettings());
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const save = async (key: NotifyKey, on: boolean) => {
    setPending(true);
    setSaved(false);
    try {
      setSettings(await updateMyNotificationSettings({ [key]: on }));
      setSaved(true);
    } catch {
      toast.error("The change wasn't saved. Try again.");
    } finally {
      setPending(false);
    }
  };

  const toggle = (key: NotifyKey, on: boolean) => {
    if (needsConfirm(key, on)) setConfirmHighOff(true);
    else void save(key, on);
  };

  if (loadError) {
    return (
      <ErrorState title="Your notifications couldn't be loaded" onRetry={() => void load()}>
        Check the internet connection, then try again.
      </ErrorState>
    );
  }
  if (!settings) return <Skeleton className="h-40" />;

  return (
    <>
      <Panel
        title="My notifications"
        description="Which alerts send a notification to your phone."
        actions={
          <span role="status" className="text-small text-muted">
            {saved ? "Saved" : ""}
          </span>
        }
        bodyClassName="divide-y divide-line px-4 py-4 sm:px-5"
      >
        {MY_NOTIFICATION_OPTIONS.map((option) => (
          <Switch
            key={option.key}
            id={`my-${option.key}`}
            label={option.label}
            hint={option.hint}
            checked={settings[option.key]}
            disabled={pending}
            onChange={(on) => toggle(option.key, on)}
          />
        ))}
        <p className="pt-3 text-small text-muted">{MY_NOTIFICATIONS_NOTE}</p>
      </Panel>
      {confirmHighOff && (
        <ConfirmDialog
          title="Turn off High notifications?"
          description={HIGH_OFF_CONFIRM}
          confirmLabel="Turn off"
          onCancel={() => setConfirmHighOff(false)}
          onConfirm={() => {
            setConfirmHighOff(false);
            void save("notify_high", false);
          }}
        />
      )}
    </>
  );
}
