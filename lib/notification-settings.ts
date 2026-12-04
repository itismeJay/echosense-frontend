// The signed-in user's own phone notifications (backend GET/PATCH /me/notification-settings).
// Pure, so node --test covers it.

export interface MyNotificationSettings {
  notify_low: boolean;
  notify_medium: boolean;
  notify_high: boolean;
}

export type NotifyKey = keyof MyNotificationSettings;

export const MY_NOTIFICATION_OPTIONS: ReadonlyArray<{ key: NotifyKey; label: string; hint: string }> = [
  { key: "notify_low", label: "Low", hint: "Minor words, no target" },
  { key: "notify_medium", label: "Medium", hint: "Insults aimed at someone" },
  { key: "notify_high", label: "High", hint: "Threats, self-harm, serious cases" },
];

export const HIGH_OFF_CONFIRM = "You won't be notified of threats or serious cases. Turn off anyway?";

export const MY_NOTIFICATIONS_NOTE =
  "You'll always see every alert in the app; these only control phone notifications.";

/** Only turning High off needs a confirmation. */
export function needsConfirm(key: NotifyKey, on: boolean): boolean {
  return key === "notify_high" && !on;
}

export function parseMyNotificationSettings(value: unknown): MyNotificationSettings {
  const record = (value ?? {}) as Record<string, unknown>;
  for (const key of ["notify_low", "notify_medium", "notify_high"] as const) {
    if (typeof record[key] !== "boolean") throw new Error(`notification settings: ${key} must be true or false`);
  }
  return {
    notify_low: record.notify_low as boolean,
    notify_medium: record.notify_medium as boolean,
    notify_high: record.notify_high as boolean,
  };
}
