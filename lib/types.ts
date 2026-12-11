import type { ReviewOutcome } from "./review-outcome";
export type Severity = "high" | "medium" | "low";
export type AlertSeverity = Severity | "unknown";
export type CanonicalSeverity = "LOW" | "MEDIUM" | "HIGH";
export type AlertStatus = "active" | "reviewed" | "resolved" | "unknown";
export type AlertTriggerType = "KEYWORD" | "ACOUSTIC" | "TEST" | "UNKNOWN";
export type DeliveryStatus = "stored" | "unknown";
export type PushStatus =
  | "pending"
  | "accepted"
  | "partial"
  | "rejected"
  | "failed"
  | "skipped"
  | "unknown";
export type AlertLanguage = "fil" | "ceb" | "en" | "mixed" | "unknown";
export type MonitoredTermLanguage = "fil" | "ceb" | "en";

export type EvidenceValue =
  | string
  | number
  | boolean
  | null
  | EvidenceValue[]
  | { [key: string]: EvidenceValue };
export type EvidenceObject = Record<string, EvidenceValue>;

/** Raw network DTO. Every property remains unknown until alert-contract validates it. */
export interface RawAlertDto {
  [key: string]: unknown;
  id?: unknown;
  event_id?: unknown;
  schema_version?: unknown;
  trigger_type?: unknown;
  severity?: unknown;
  severity_level?: unknown;
  created_at?: unknown;
}

export interface SeverityEvidence {
  level: CanonicalSeverity;
  reasons: string[];
  term_categories?: Record<string, string[]>;
  supporting_evidence?: string[];
}

export interface MatchedTerm {
  term_id: number;
  term: string;
  language: MonitoredTermLanguage;
  match_type: string;
}

/** A matched term the global dictionary does not hold: a school word, or kept as heard. */
export interface UnlistedTerm {
  term: string;
  language: MonitoredTermLanguage | null;
  match_type: string;
  source: "school" | "unlisted";
}

export interface User {
  id: string;
  email: string;
  /** Optional display name; show the email when it is missing. */
  full_name?: string | null;
  role: "admin" | "staff" | "counselor";
  /** "active", or for self-signups "pending_approval" / "rejected". */
  account_status?: string;
  school_id?: string | null;
  is_super_admin?: boolean;
  must_change_password?: boolean;
  /** False until they open the activation link from the welcome email. */
  email_verified?: boolean;
  /** Teachers only: the classrooms whose alerts they see and are pushed. */
  classroom_ids?: string[];
}

/** POST /auth/verify-email: the account's state after verifying. */
export interface VerifyEmailResult {
  status: string | null;
  message: string | null;
}

/** A self-signup waiting for approval (GET /users/pending): role is "pending". */
export interface PendingSignup {
  id: string;
  email: string;
  full_name?: string | null;
  role: string;
  account_status?: string;
  /** False until they open the verification link; only verified sign-ups can be approved. */
  email_verified?: boolean;
  /** When they signed up; null for accounts made before this was recorded. */
  created_at?: string | null;
}

export interface PasswordResetResult {
  user: User;
  /** Shown once to the administrator; the person changes it at next sign-in. */
  temporary_password: string;
}

export interface School {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}

export interface AlertAcknowledger {
  id: number | string;
  /** The user's email: users have no display name. */
  name: string;
  role: string;
}

export interface Alert {
  id: number;
  event_id?: string | null;
  schema_version: number | null;
  trigger_type: AlertTriggerType;
  severity: AlertSeverity;
  severity_level: CanonicalSeverity;
  severity_reasons: string[];
  severity_evidence?: SeverityEvidence | null;
  review_message: string;
  review_notice?: string | null;
  confidence?: number | null;
  duration?: number | null;
  location: string;
  classroom_id?: string | null;
  school_id?: string | null;
  classroom_name?: string | null;
  school_name?: string | null;
  device_id?: string | null;
  device_code?: string | null;
  device_display_name?: string | null;
  device_identifier?: string | null;
  device_source?: EvidenceObject | null;
  status: AlertStatus;
  review_outcome?: ReviewOutcome | null;
  review_note?: string | null;
  created_at: string;
  event_start_timestamp?: string | null;
  event_end_timestamp?: string | null;
  trigger_timestamp?: string | null;
  test_mode: boolean;
  /** Stored but not pushed: it happened outside the school's hours. */
  outside_school_hours: boolean;
  delivery_status: DeliveryStatus;
  push_status: PushStatus;
  push_attempt_count?: number | null;
  push_submitted_at?: string | null;

  // ── Rich evidence (all optional — backend may omit on older alerts) ──
  transcript?: string | null;
  transcribed_text?: string | null;
  transcription_status?: string | null;
  monitored_terms: EvidenceValue[];
  monitored_word_detected?: boolean | null;
  monitored_word_occurrences: EvidenceObject[];
  acoustic_trigger_evidence?: EvidenceObject | null;
  detailed_acoustic_evidence?: EvidenceObject | null;
  tone_evidence?: EvidenceObject | null;
  repetition_evidence?: EvidenceObject | null;
  direct_address_evidence?: EvidenceObject | null;
  laughter_context?: EvidenceObject | null;
  detected_words?: string[] | null;
  yamnet_class?: string | null;
  yamnet_score?: number | null;
  yamnet_ran?: boolean | null;
  emotion?: string | null;
  rms?: number | null;
  energy_variance?: number | null;
  zero_crossing_rate?: number | null;
  peak_to_average?: number | null;
  waveform_snapshot?: number[] | null;

  // ── Classification (optional for legacy alerts) ──
  categories?: string[] | null;
  language?: AlertLanguage | null;
  language_confidence?: number | null;
  matched_terms?: MatchedTerm[] | null;
  unlisted_terms?: UnlistedTerm[] | null;
  /** Ongoing incident: set by the device's POST /alerts/{event_id}/update. */
  occurrence_count?: number | null;
  update_reason?: string | null;
  updated_at?: string | null;
  /** Possible but uncertain detection: stored, never pushed. */
  needs_review?: boolean;
  /** The edge flagged it for prompt action (threat, self-harm, repeated HIGH). */
  action_needed?: boolean;
  action_needed_reason?: string | null;
  /** Who first moved it out of "active", and when. */
  acknowledged_by?: AlertAcknowledger | null;
  acknowledged_at?: string | null;
  hard_hits?: string[] | null;
  soft_hits?: string[] | null;
  duration_gate?: string | null;
  required_duration?: number | null;
}

export interface SchoolSummary {
  id: string;
  name: string;
}

export interface ClassroomDeviceSummary {
  id: string;
  device_code: string;
  display_name: string;
  is_active: boolean;
}

export interface ClassroomTeacher {
  id: string;
  email: string;
  full_name: string | null;
}

export interface Classroom {
  id: string;
  school_id: string;
  school_name: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  devices: ClassroomDeviceSummary[];
  /** Teachers who see and are pushed this classroom's alerts. */
  teachers: ClassroomTeacher[];
}

export type DeviceAssignmentState = "assigned" | "unassigned";

/** QR setup lifecycle. unclaimed: ready to add; claimed: in a room, waiting for the box;
 * active: the box holds its key; disabled: turned off; removed: needs a super-admin reset. */
export type DeviceLifecycleStatus = "unclaimed" | "claimed" | "active" | "disabled" | "removed";
export type WifiConnectionStatus = "connected" | "disconnected";

export interface EdgeDevice {
  id: string;
  device_code: string;
  display_name: string;
  school_id: string | null;
  school_name: string | null;
  classroom_id: string | null;
  classroom_name: string | null;
  assignment_state: DeviceAssignmentState;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_seen_at: string | null;
  assigned_at: string | null;
  key_rotated_at: string | null;
  /** Absent from older backends; use lifecycleOf() from lib/device-setup. */
  status?: DeviceLifecycleStatus;
  claimed_at?: string | null;
  activated_at?: string | null;
  /** Non-secret status reported by the device heartbeat. */
  wifi_status?: WifiConnectionStatus | null;
  wifi_ssid?: string | null;
  wifi_local_url?: string | null;
}

/** A box from POST /devices/provision or a reset: the codes are shown only once. */
export interface ProvisionedBox {
  device: EdgeDevice;
  device_code: string;
  claim_code: string;
  box_secret: string;
  qr_payload: string;
}

export interface ClassroomCreateRequest {
  school_id: string;
  name: string;
}

export interface ClassroomUpdateRequest {
  name?: string;
  is_active?: boolean;
}

export interface DeviceCreateRequest {
  device_code: string;
  display_name: string;
  school_id?: string;
  classroom_id?: string;
}

export interface DeviceUpdateRequest {
  display_name?: string;
}

export interface DeviceAssignmentRequest {
  classroom_id: string;
  expected_current_classroom_id?: string | null;
}

export interface DeviceRegistrationResult {
  device: EdgeDevice;
  device_key: string;
  warning: "Store this key securely. It will not be shown again.";
}

export type DeviceRotationResult = DeviceRegistrationResult;

export interface ClassroomFilters {
  school_id?: string;
  is_active?: boolean;
}

export interface DeviceFilters {
  school_id?: string;
  classroom_id?: string;
  is_active?: boolean;
  unassigned?: boolean;
}

export interface AlertFilters {
  event_id?: string;
  classroom_id?: string;
  school_id?: string;
  device_id?: string;
  category?: string;
  language?: AlertLanguage;
  severity?: string;
  duration_gate?: string;
  status?: "active" | "reviewed" | "resolved";
  needs_review?: boolean;
  action_needed?: boolean;
  /** ISO timestamps; date_to is exclusive. */
  date_from?: string;
  date_to?: string;
  skip?: number;
  limit?: number;
}

export interface CategoryStats {
  academic_shaming?: number;
  appearance_shaming?: number;
  body_shaming?: number;
  emotional_taunting?: number;
  threat?: number;
  [key: string]: number | undefined;
}

export interface DailySummary {
  total: number;
  high: number;
  medium: number;
  low: number;
  top_category?: string | null;
}

export interface AnalyticsSummary {
  today: DailySummary;
  week?: DailySummary;
}

export interface HeartbeatStatus {
  last_heartbeat: string | null;
  device_status?: "online" | "offline";
}

export interface EmotionBreakdown {
  angry: number;
  aggressive: number;
  distressed: number;
  upset: number;
  neutral: number;
  unknown: number;
}

export interface LogsStats {
  total_alerts: number;
  high_severity: number;
  medium_severity: number;
  low_severity: number;

  // ── Evidence aggregates (optional) ──
  emotion_breakdown?: EmotionBreakdown;
  top_detected_words?: string[];
  average_confidence?: number;
}

export interface DictionaryEntry {
  term_id: number;
  slur_text: string;
  language: MonitoredTermLanguage;
  severity_weight: number;
  added_at?: string;
}

export type AuditLogStatus = "SUCCESS" | "FAILURE";

export interface AuditLog {
  id: string;
  done_at: string | null;
  done_by_user_id: string | null;
  done_by_email: string | null;
  done_by_role: string | null;
  /** The actor's current name (looked up when the log is read). */
  done_by_full_name: string | null;
  action_done: string;
  affected_item_type: string;
  affected_item_id: string | null;
  affected_item_name: string | null;
  result: AuditLogStatus | null;
  details: string | null;
  ip_address: string | null;
  browser_or_app: string | null;
  request_id: string | null;
  extra_details: Record<string, unknown> | null;
  saved_at: string | null;
}

export interface AuditLogFilters {
  page: number;
  page_size: number;
  search: string;
  done_by_email: string;
  done_by_role: string;
  action_done: string;
  affected_item_type: string;
  result: AuditLogStatus | "";
  date_from: string;
  date_to: string;
  sort_order: "asc" | "desc";
}

export interface AuditLogListResponse {
  items: AuditLog[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface SystemSettings {
  setting_id: number;
  device_status: "online" | "offline";
  last_heartbeat: string | null;
  stt_model_version: string;
  yamnet_version: string;
  last_ota_update?: string | null;
  updated_at?: string | null;
  cpu_usage?: number;
  temperature?: number;
  uptime_seconds?: number;
}

export interface Report {
  report_id: string | number;
  generated_at: string;
  total_incidents: number;
  date_from?: string;
  date_to?: string;
  generated_by_email?: string | null;
  outcome_counts?: Record<string, number> | null;
}

export interface PiLog {
  id?: number | string;
  timestamp: string;
  type: string;
  message: string;
}

export interface SystemLogsResponse {
  lines: PiLog[];
  total: number;
}

export interface DeviceStatusItem {
  id: string;
  display_name: string;
  device_code: string;
  school_id: string | null;
  school_name: string | null;
  classroom_id: string | null;
  classroom_name: string | null;
  is_active: boolean;
  status?: DeviceLifecycleStatus;
  last_seen_at: string | null;
  online: boolean;
}

export interface DeviceStatusResponse {
  checked_at: string;
  online_window_seconds: number;
  devices: DeviceStatusItem[];
}

export interface SchoolSummaryCard {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  alerts_needing_review: number;
  high_today: number;
  alerts_this_week: number;
  devices_online: number;
  devices_total: number;
  users: { admin: number; counselor: number; staff: number };
}
