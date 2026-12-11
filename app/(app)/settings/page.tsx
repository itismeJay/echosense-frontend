"use client";

import DetectionInfo from "@/components/settings/DetectionInfo";
import JoinCodeSettings from "@/components/settings/JoinCodeSettings";
import MyNotifications from "@/components/settings/MyNotifications";
import NotificationsSettings from "@/components/settings/NotificationsSettings";
import RiskThresholdsSettings from "@/components/settings/RiskThresholdsSettings";
import { useSettingsMode } from "@/components/settings/shared";
import { accessRoleOf } from "@/lib/access";
import { useCurrentUser } from "@/lib/auth";
import { useSchoolScope } from "@/lib/school-scope";

export default function SettingsPage() {
  const mode = useSettingsMode();
  const user = useCurrentUser();
  const scope = useSchoolScope();
  if (!mode || !user) return null;
  const role = accessRoleOf(user) ?? "";
  const schoolId = role === "super_admin" ? scope?.id : user.school_id;
  return (
    <div className="max-w-2xl space-y-6">
      <MyNotifications />
      {mode === "platform" ? (
        <DetectionInfo />
      ) : (
        <>
          {["admin", "super_admin", "counselor"].includes(role) && <RiskThresholdsSettings />}
          {["admin", "super_admin"].includes(role) && <NotificationsSettings />}
          {["admin", "super_admin"].includes(role) && schoolId && <JoinCodeSettings schoolId={schoolId} />}
        </>
      )}
    </div>
  );
}
