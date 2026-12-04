"use client";

import Link from "next/link";
import { describeSchoolHours } from "@/lib/school-settings";
import { SettingsLoadError, SettingsLoading, useSchoolSettings } from "./shared";

/** School hours reminder under My notifications. Phone alerts are each person's choice now. */
export default function NotificationsSettings() {
  const { settings, loadError, load } = useSchoolSettings();

  if (loadError) return <SettingsLoadError onRetry={() => void load()} />;
  if (!settings) return <SettingsLoading />;

  return (
    <p className="max-w-2xl text-body text-muted">
      {settings.school_hours.enabled
        ? `School hours: ${describeSchoolHours(settings.school_hours)}. Outside these hours alerts are saved but no phone alert is sent.`
        : "School hours are off, so phone alerts can be sent at any time."}{" "}
      <Link href="/settings/hours" className="text-link underline">
        Change school hours
      </Link>
    </p>
  );
}
