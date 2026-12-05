// Plain words for values that come from the server, so no raw field names, enum values
// or snake_case reach the screen. Unknown values become sentence case ("door_sensor" ->
// "Door sensor").

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Platform administrator",
  admin: "School administrator",
  counselor: "Guidance counselor",
  staff: "Teacher",
};

const VALUE_LABELS: Record<string, string> = {
  ...ROLE_LABELS,
  needs_review: "Needs checking",
  action_needed: "Action needed",
  active: "Needs review",
  reviewed: "Reviewed",
  resolved: "Resolved",
  normal: "Normal",
  watch: "Watch",
  high: "High",
  medium: "Medium",
  low: "Low",
  unclaimed: "Not set up",
  claimed: "Waiting for the box",
  removed: "Removed",
  success: "Success",
  failure: "Failed",
  auth: "Sign-in",
  authentication: "Sign-in",
  user: "Person",
  users: "People",
  classroom: "Classroom",
  classroom_teachers: "Classroom teachers",
  device: "Device",
  school_settings: "School settings",
  school_terms: "School words",
  system_settings: "System settings",
  alert: "Alert",
  school: "School",
};

/** Sentence case for an unknown machine value: "SCHOOL_HOURS" -> "School hours". */
export function humanize(value: string): string {
  const words = value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.\s]+/g, " ")
    .trim()
    .toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "";
}

export function plainLabel(value: string | null | undefined, fallback = "—"): string {
  if (!value?.trim()) return fallback;
  const key = value.trim().replace(/[\s-]+/g, "_").toLowerCase();
  return VALUE_LABELS[key] ?? humanize(value);
}

export function roleLabel(role: string | null | undefined): string {
  if (!role?.trim()) return "Role unavailable";
  return ROLE_LABELS[role.trim().toLowerCase()] ?? humanize(role);
}
