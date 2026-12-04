"use client";

import DetectionInfo from "@/components/settings/DetectionInfo";
import MyNotifications from "@/components/settings/MyNotifications";
import NotificationsSettings from "@/components/settings/NotificationsSettings";
import { useSettingsMode } from "@/components/settings/shared";
import { accessRoleOf } from "@/lib/access";
import { useCurrentUser } from "@/lib/auth";

export default function SettingsPage() {
  const mode = useSettingsMode();
  const user = useCurrentUser();
  if (!mode || !user) return null;
  return (
    <div className="max-w-2xl space-y-6">
      <MyNotifications />
      {mode === "platform" ? <DetectionInfo /> : ["admin", "super_admin"].includes(accessRoleOf(user) ?? "") && <NotificationsSettings />}
    </div>
  );
}
