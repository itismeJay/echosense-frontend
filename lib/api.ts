import {
  ApiContractError,
  auditFiltersToApiSearchParams,
  parseAuditLogListResponse,
} from "./audit-log";
import {
  parseAlertListResponse,
  parseAlertListResult,
  parseAlertResponse,
} from "./alert-contract";
import type { AlertListParseResult } from "./alert-contract";
import type { NotificationWarning, RoomRiskResponse, TopWordsResponse } from "./dashboard";
import { API_URL } from "./config";
import type { ReviewOutcome } from "./review-outcome";
import { buildApiHeaders } from "./api-headers";
import {
  dictionaryQueryParams,
  parseDictionaryEntry,
  parseDictionaryListResponse,
  parseTotalCount,
} from "./dictionary-contract";
import {
  parseSystemSettings,
} from "./settings";
import {
  parseGlobalTermForSchool,
  parseSchoolSettings,
  parseSchoolTerm,
  parseSchoolTerms,
  type GlobalTermForSchool,
  type NewSchoolTermForm,
  type SchoolSettings,
  type SchoolSettingsUpdate,
  type SchoolTerm,
  type SchoolTerms,
} from "./school-settings";
import {
  parseClassroomListResponse,
  parseClassroomResponse,
  parseDeviceKeyResponse,
  parseEdgeDeviceListResponse,
  parseEdgeDeviceResponse,
} from "./multi-room-contract";
import { parseProvisionedBox, type ClaimCodes } from "./device-setup";
import { parseMyNotificationSettings, type MyNotificationSettings } from "./notification-settings";
import { reportExportPath, type ReportFormat, type ReportSummary } from "./reports";
import type {
  Alert,
  AlertFilters,
  AnalyticsSummary,
  AuditLogFilters,
  AuditLogListResponse,
  CategoryStats,
  DictionaryEntry,
  Classroom,
  ClassroomCreateRequest,
  ClassroomFilters,
  ClassroomUpdateRequest,
  DeviceAssignmentRequest,
  DeviceCreateRequest,
  DeviceFilters,
  DeviceRegistrationResult,
  DeviceRotationResult,
  DeviceStatusResponse,
  SchoolSummaryCard,
  DeviceUpdateRequest,
  EdgeDevice,
  HeartbeatStatus,
  LogsStats,
  MonitoredTermLanguage,
  PiLog,
  Report,
  School,
  SystemLogsResponse,
  SystemSettings,
  PasswordResetResult,
  PendingSignup,
  VerifyEmailResult,
  ProvisionedBox,
  User,
} from "./types";
import { parseValidJwtClaims } from "./auth-token";
import { parseNotificationPage, parseUnreadCount, type NotificationPage } from "./notification-feed";
import { clearSessionCookies, handleForbiddenResponse } from "./session";
import { parseSchool, parseSchoolList } from "./schools-contract";
import { getSchoolScope, withSchoolScope } from "./school-scope";
import type { NewUserPayload } from "./user-admin";
import type { SignupPayload } from "./signup";
import type { DeviceWifi, WifiCommand } from "./wifi-settings";
import {
  PASSWORD_CHANGE_MESSAGE,
  SCHOOL_INACTIVE_MESSAGE,
  errorCodeOf,
  errorMessageOf,
} from "./session-errors";

const API_TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  public readonly status: number;
  /** The backend's error code, e.g. TOKEN_EXPIRED, when it sent one. */
  public readonly code: string | null;
  /** Seconds from a 429's Retry-After header, when it sent one. */
  public readonly retryAfter: number | null;

  constructor(status: number, message: string, code: string | null = null, retryAfter: number | null = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSystemLogsResponse(value: unknown): SystemLogsResponse {
  const endpoint = "/system/logs";
  if (!isRecord(value)) {
    throw new ApiContractError(endpoint, "expected an object");
  }
  if (!Array.isArray(value.lines)) {
    throw new ApiContractError(endpoint, "expected lines to be an array");
  }
  if (typeof value.total !== "number") {
    throw new ApiContractError(endpoint, "expected total to be a number");
  }

  const lines = value.lines.map((line, index): PiLog => {
    if (
      !isRecord(line) ||
      (line.id !== undefined &&
        typeof line.id !== "number" &&
        typeof line.id !== "string") ||
      typeof line.timestamp !== "string" ||
      Number.isNaN(Date.parse(line.timestamp)) ||
      typeof line.type !== "string" ||
      typeof line.message !== "string"
    ) {
      throw new ApiContractError(
        endpoint,
        `line ${index} does not match the system-log schema`
      );
    }
    return {
      id: line.id as number | string | undefined,
      timestamp: line.timestamp,
      type: line.type,
      message: line.message,
    };
  });

  return { lines, total: value.total };
}

function getToken(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const token = document.cookie
    .split("; ")
    .find(r => r.startsWith("echosense_token="))
    ?.split("=")[1];
  if (token && !parseValidJwtClaims(token)) {
    clearSessionCookies();
    return undefined;
  }
  return token;
}

function getRequestSignal(externalSignal?: AbortSignal | null): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(API_TIMEOUT_MS);
  return externalSignal
    ? AbortSignal.any([externalSignal, timeoutSignal])
    : timeoutSignal;
}

function getApiErrorMessage(status: number): string {
  if (status === 400) return "The request could not be completed.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "The requested record was not found.";
  if (status === 409) return "The request conflicts with a recent change.";
  if (status === 422) return "Please check the information you entered.";
  if (status >= 500) return "The EchoSense service is temporarily unavailable.";
  return "The request could not be completed.";
}

async function readResponseBody(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return undefined;
  }
}

function responseErrorMessage(status: number, value: unknown): string {
  const fallback = getApiErrorMessage(status);
  if (![400, 403, 404, 409, 410, 422, 429].includes(status) || !isRecord(value)) return fallback;
  const structured = errorMessageOf(value.detail);
  if (structured) return structured;
  if (typeof value.detail === "string" && value.detail.trim()) {
    return value.detail.trim().slice(0, 300);
  }
  if (status === 422 && Array.isArray(value.detail)) {
    const messages = value.detail
      .map((item) =>
        isRecord(item) && typeof item.msg === "string"
          ? item.msg.replace(/^Value error, /, "").trim()
          : ""
      )
      .filter(Boolean);
    if (messages.length > 0) return messages.slice(0, 3).join(" ").slice(0, 300);
  }
  return fallback;
}

function handleUnauthorizedResponse() {
  if (typeof document === "undefined") return;
  clearSessionCookies();
  window.location.href = "/login";
}

async function apiRequest(
  path: string,
  options?: RequestInit
): Promise<Response> {
  const token = getToken();
  const headers = buildApiHeaders(token, options?.headers);
  let res: Response;
  try {
    // Inside a school, a super admin's every request carries that school's id.
    res = await fetch(`${API_URL}${withSchoolScope(path, getSchoolScope())}`, {
      cache: "no-store",
      ...options,
      signal: getRequestSignal(options?.signal),
      headers,
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError(0, "The request took too long. Please try again.");
    }
    throw new ApiError(0, "Unable to connect to the EchoSense service.");
  }
  if (res.status === 401) {
    handleUnauthorizedResponse();
    throw new ApiError(401, "Unauthorized");
  }
  if (!res.ok) {
    const body = res.status === 204 ? undefined : await readResponseBody(res);
    if (res.status === 403) {
      const kind = handleForbiddenResponse(isRecord(body) ? body.detail : undefined);
      if (kind === "password_change_required") {
        throw new ApiError(403, PASSWORD_CHANGE_MESSAGE);
      }
      if (kind === "school_inactive") {
        throw new ApiError(403, SCHOOL_INACTIVE_MESSAGE);
      }
    }
    const code = isRecord(body) ? errorCodeOf(body.detail) : null;
    throw new ApiError(res.status, responseErrorMessage(res.status, body), code);
  }
  return res;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await apiRequest(path, options);
  return res.json() as Promise<T>;
}

export async function getAlerts(params?: AlertFilters): Promise<Alert[]> {
  return (await getAlertsWithMetadata(params)).alerts;
}

export async function getAlertsWithMetadata(
  params?: AlertFilters
): Promise<AlertListParseResult> {
  const qs = new URLSearchParams();
  if (params?.event_id) qs.set("event_id", params.event_id);
  if (params?.classroom_id) qs.set("classroom_id", params.classroom_id);
  if (params?.school_id) qs.set("school_id", params.school_id);
  if (params?.device_id) qs.set("device_id", params.device_id);
  if (params?.category) qs.set("category", params.category);
  if (params?.language) qs.set("language", params.language);
  if (params?.severity) qs.set("severity", params.severity);
  if (params?.duration_gate) qs.set("duration_gate", params.duration_gate);
  if (params?.status) qs.set("status", params.status);
  if (params?.needs_review !== undefined) qs.set("needs_review", String(params.needs_review));
  if (params?.action_needed !== undefined) qs.set("action_needed", String(params.action_needed));
  if (params?.date_from) qs.set("date_from", params.date_from);
  if (params?.date_to) qs.set("date_to", params.date_to);
  if (params?.skip !== undefined) qs.set("skip", String(params.skip));
  if (params?.limit !== undefined) qs.set("limit", String(params.limit));
  const query = qs.toString();
  const value = await apiFetch<unknown>(
    `/alerts/${query ? `?${query}` : ""}`
  );
  return parseAlertListResult(value, "/alerts/");
}

function addBooleanParam(
  query: URLSearchParams,
  name: string,
  value: boolean | undefined
) {
  if (value !== undefined) query.set(name, String(value));
}

export async function getClassrooms(
  filters?: ClassroomFilters
): Promise<Classroom[]> {
  const query = new URLSearchParams();
  if (filters?.school_id) query.set("school_id", filters.school_id);
  addBooleanParam(query, "is_active", filters?.is_active);
  const endpoint = `/classrooms${query.size ? `?${query}` : ""}`;
  return parseClassroomListResponse(await apiFetch<unknown>(endpoint), endpoint);
}

export async function getClassroom(classroomId: string): Promise<Classroom> {
  const endpoint = `/classrooms/${encodeURIComponent(classroomId)}`;
  return parseClassroomResponse(await apiFetch<unknown>(endpoint), endpoint);
}

export async function createClassroom(
  input: ClassroomCreateRequest
): Promise<Classroom> {
  const endpoint = "/classrooms";
  return parseClassroomResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    endpoint
  );
}

export async function updateClassroom(
  classroomId: string,
  input: ClassroomUpdateRequest
): Promise<Classroom> {
  const endpoint = `/classrooms/${encodeURIComponent(classroomId)}`;
  return parseClassroomResponse(
    await apiFetch<unknown>(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    endpoint
  );
}

export async function getDevices(filters?: DeviceFilters): Promise<EdgeDevice[]> {
  const query = new URLSearchParams();
  if (filters?.school_id) query.set("school_id", filters.school_id);
  if (filters?.classroom_id) query.set("classroom_id", filters.classroom_id);
  addBooleanParam(query, "is_active", filters?.is_active);
  addBooleanParam(query, "unassigned", filters?.unassigned);
  const endpoint = `/devices${query.size ? `?${query}` : ""}`;
  return parseEdgeDeviceListResponse(await apiFetch<unknown>(endpoint), endpoint);
}

export async function getDevice(deviceId: string): Promise<EdgeDevice> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}`;
  return parseEdgeDeviceResponse(await apiFetch<unknown>(endpoint), endpoint);
}

export async function registerDevice(
  input: DeviceCreateRequest
): Promise<DeviceRegistrationResult> {
  const endpoint = "/devices";
  return parseDeviceKeyResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    endpoint
  );
}

export async function updateDevice(
  deviceId: string,
  input: DeviceUpdateRequest
): Promise<EdgeDevice> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}`;
  return parseEdgeDeviceResponse(
    await apiFetch<unknown>(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    endpoint
  );
}

async function deviceAction(
  deviceId: string,
  action: "assign" | "unassign" | "disable" | "enable",
  input?: DeviceAssignmentRequest
): Promise<EdgeDevice> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}/${action}`;
  return parseEdgeDeviceResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      ...(input
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          }
        : {}),
    }),
    endpoint
  );
}

export function assignDevice(
  deviceId: string,
  input: DeviceAssignmentRequest
): Promise<EdgeDevice> {
  return deviceAction(deviceId, "assign", input);
}

export function unassignDevice(deviceId: string): Promise<EdgeDevice> {
  return deviceAction(deviceId, "unassign");
}

export function disableDevice(deviceId: string): Promise<EdgeDevice> {
  return deviceAction(deviceId, "disable");
}

export function enableDevice(deviceId: string): Promise<EdgeDevice> {
  return deviceAction(deviceId, "enable");
}

export async function rotateDeviceKey(
  deviceId: string
): Promise<DeviceRotationResult> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}/rotate-key`;
  return parseDeviceKeyResponse(
    await apiFetch<unknown>(endpoint, { method: "POST" }),
    endpoint
  );
}

// --- QR device setup -------------------------------------------------------------

/** Super admin: create unclaimed boxes. Their setup codes come back only in this answer. */
export async function provisionBoxes(count: number): Promise<ProvisionedBox[]> {
  const endpoint = "/devices/provision";
  const body = await apiFetch<unknown>(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ count }),
  });
  const boxes = (body as { boxes?: unknown })?.boxes;
  if (!Array.isArray(boxes)) throw new Error("The server's answer did not list the new boxes.");
  return boxes.map((box) => parseProvisionedBox(box, (device) => parseEdgeDeviceResponse(device, endpoint)));
}

/** Super admin: revoke the key, detach, and issue a new sticker for a box. */
export async function resetBox(deviceId: string): Promise<ProvisionedBox> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}/reset`;
  return parseProvisionedBox(
    await apiFetch<unknown>(endpoint, { method: "POST" }),
    (device) => parseEdgeDeviceResponse(device, endpoint)
  );
}

/** School admin: add a scanned (or typed) box to a classroom. No key is ever shown. */
export async function claimDevice(classroomId: string, codes: ClaimCodes): Promise<EdgeDevice> {
  const endpoint = `/classrooms/${encodeURIComponent(classroomId)}/devices/claim`;
  return parseEdgeDeviceResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_code: codes.device_code, claim_code: codes.claim_code }),
    }),
    endpoint
  );
}

/** Move a device to another classroom of the same school; it keeps working. */
export async function moveDevice(deviceId: string, classroomId: string): Promise<EdgeDevice> {
  const endpoint = `/devices/${encodeURIComponent(deviceId)}/move`;
  return parseEdgeDeviceResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classroom_id: classroomId }),
    }),
    endpoint
  );
}

/** Take a device out of the school: its key stops working at once. */
export async function removeDevice(deviceId: string): Promise<void> {
  await apiFetch<unknown>(`/devices/${encodeURIComponent(deviceId)}/remove`, { method: "POST" });
}

export async function getAlert(alertId: number): Promise<Alert> {
  const endpoint = `/alerts/${alertId}`;
  return parseAlertResponse(
    await apiFetch<unknown>(endpoint),
    endpoint
  );
}

/** Mark an alert reviewed or resolved, or set it back to needing review. */
export async function reviewAlert(
  alertId: number,
  status: "active" | "reviewed" | "resolved",
  review: { outcome?: ReviewOutcome; note?: string } = {}
): Promise<Alert> {
  const endpoint = `/alerts/${alertId}/review`;
  const note = review.note?.trim();
  return parseAlertResponse(
    await apiFetch<unknown>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(review.outcome ? { outcome: review.outcome } : {}), ...(note ? { note } : {}) }),
    }),
    endpoint
  );
}

export async function getCategoryStats(): Promise<CategoryStats> {
  return apiFetch<CategoryStats>("/alerts/analytics/categories");
}

export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  return apiFetch<AnalyticsSummary>("/alerts/analytics/summary");
}

/** Each classroom device's own check-in and Online/Offline state, for any signed-in role. */
export async function getDeviceStatuses(): Promise<DeviceStatusResponse> {
  return apiFetch<DeviceStatusResponse>("/devices/status");
}

/** One card per school for the super admin's All schools page. */
export async function getSchoolSummaries(): Promise<SchoolSummaryCard[]> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return apiFetch<SchoolSummaryCard[]>(`/schools/summary?tz=${encodeURIComponent(tz)}`);
}

export async function getHeartbeat(): Promise<HeartbeatStatus> {
  return apiFetch<HeartbeatStatus>("/system-settings/heartbeat");
}

export async function checkBackendHealth(): Promise<void> {
  await apiRequest("/health");
}

export async function createAlert(input: Omit<Alert, "id">): Promise<Alert> {
  return parseAlertResponse(
    await apiFetch<unknown>("/alerts/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    "/alerts/"
  );
}

export async function getLogs(): Promise<Alert[]> {
  const value = await apiFetch<unknown>("/logs/");
  return parseAlertListResponse(value, "/logs/");
}

export async function getLogsStats(): Promise<LogsStats> {
  return apiFetch<LogsStats>("/logs/stats");
}

// Per-school settings. Inside a school, apiRequest adds the entered school's id, which is
// how a super admin edits that school; a school admin always edits their own.
export async function getSchoolSettings(): Promise<SchoolSettings> {
  return parseSchoolSettings(await apiFetch<unknown>("/school-settings"));
}

export async function updateSchoolSettings(update: SchoolSettingsUpdate): Promise<SchoolSettings> {
  return parseSchoolSettings(
    await apiFetch<unknown>("/school-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    })
  );
}

export async function getSchoolTerms(): Promise<SchoolTerms> {
  return parseSchoolTerms(await apiFetch<unknown>("/school-settings/terms"));
}

export async function addSchoolTerm(term: NewSchoolTermForm): Promise<SchoolTerm> {
  return parseSchoolTerm(
    await apiFetch<unknown>("/school-settings/terms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(term),
    })
  );
}

export async function deleteSchoolTerm(termId: number): Promise<void> {
  await apiRequest(`/school-settings/terms/${termId}`, { method: "DELETE" });
}

export async function setGlobalTermForSchool(termId: number, enabled: boolean): Promise<GlobalTermForSchool> {
  return parseGlobalTermForSchool(
    await apiFetch<unknown>(`/school-settings/global-terms/${termId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    })
  );
}

export async function getUsers(): Promise<User[]> {
  return apiFetch<User[]>("/users");
}

/** Self-signups waiting for approval, oldest first. */
export async function getPendingUsers(): Promise<PendingSignup[]> {
  return apiFetch<PendingSignup[]>("/users/pending");
}

export async function approveUser(
  userId: string,
  body: { role: "teacher" | "counselor"; classroom_ids: string[] }
): Promise<User> {
  return apiFetch<User>(`/users/${encodeURIComponent(userId)}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function rejectUser(userId: string, body: { reason?: string }): Promise<User> {
  return apiFetch<User>(`/users/${encodeURIComponent(userId)}/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function updateUser(userId: string, body: { full_name: string | null }): Promise<User> {
  return apiFetch<User>(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function getJoinCode(schoolId: string): Promise<string> {
  const value = await apiFetch<unknown>(`/schools/${encodeURIComponent(schoolId)}/join-code`);
  return parseJoinCode(value);
}

export async function regenerateJoinCode(schoolId: string): Promise<string> {
  const value = await apiFetch<unknown>(`/schools/${encodeURIComponent(schoolId)}/join-code/regenerate`, {
    method: "POST",
  });
  return parseJoinCode(value);
}

function parseJoinCode(value: unknown): string {
  if (!isRecord(value) || typeof value.join_code !== "string" || !value.join_code) {
    throw new ApiContractError("/schools/{id}/join-code", "expected join_code");
  }
  return value.join_code;
}

/** Replace the classrooms a teacher sees and is pushed alerts for. */
export async function setUserClassrooms(userId: string, classroomIds: string[]): Promise<User> {
  return apiFetch<User>(`/users/${encodeURIComponent(userId)}/classrooms`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ classroom_ids: classroomIds }),
  });
}

/** Set a temporary password the person must change at their next sign-in. */
export async function resetUserPassword(userId: string): Promise<PasswordResetResult> {
  return apiFetch<PasswordResetResult>(`/users/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
  });
}

export async function createUser(data: NewUserPayload): Promise<User> {
  return apiFetch<User>("/users/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function getDictionary(): Promise<DictionaryEntry[]> {
  return parseDictionaryListResponse(
    await apiFetch<unknown>("/dictionary/")
  );
}

export interface DictionaryQuery {
  search?: string;
  language?: MonitoredTermLanguage | "";
  skip: number;
  limit: number;
}

export async function getDictionaryPage(
  query: DictionaryQuery,
  signal?: AbortSignal
): Promise<{ entries: DictionaryEntry[]; total: number }> {
  const params = dictionaryQueryParams(query);
  const response = await apiRequest(`/dictionary/?${params}`, { signal });
  const entries = parseDictionaryListResponse(await response.json());
  return { entries, total: parseTotalCount(response.headers.get("x-total-count"), entries.length) };
}

export async function addDictionaryEntry(entry: {
  slur_text: string;
  language: MonitoredTermLanguage;
  severity_weight: number;
}): Promise<DictionaryEntry> {
  return parseDictionaryEntry(
    await apiFetch<unknown>("/dictionary/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    })
  );
}

export async function deleteDictionaryEntry(termId: number): Promise<void> {
  await apiRequest(`/dictionary/${termId}`, {
    method: "DELETE",
  });
}

export async function getAuditLogs(
  filters: AuditLogFilters,
  signal?: AbortSignal
): Promise<AuditLogListResponse> {
  const query = auditFiltersToApiSearchParams(filters).toString();
  const value = await apiFetch<unknown>(`/audit-logs?${query}`, { signal });
  return parseAuditLogListResponse(value);
}

export interface AuditLogExport {
  blob: Blob;
  filename: string | null;
}

function getDownloadFilename(response: Response): string | null {
  const disposition = response.headers.get("content-disposition");
  if (!disposition) return null;

  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const simpleMatch = disposition.match(/filename="?([^";]+)"?/i);
  const encodedFilename = utf8Match?.[1] ?? simpleMatch?.[1];
  if (!encodedFilename) return null;

  let filename = encodedFilename;
  try {
    filename = decodeURIComponent(encodedFilename);
  } catch {
    // Use the valid, undecoded header value.
  }
  const safeFilename = filename.split(/[\\/]/).pop()?.trim();
  return safeFilename || null;
}

export async function exportAuditLogs(
  filters: AuditLogFilters
): Promise<AuditLogExport> {
  const query = auditFiltersToApiSearchParams(filters, {
    includePagination: false,
  }).toString();
  const response = await apiRequest(`/audit-logs/export?${query}`);
  return {
    blob: await response.blob(),
    filename: getDownloadFilename(response),
  };
}

export async function getSystemSettings(): Promise<SystemSettings> {
  return parseSystemSettings(
    await apiFetch<unknown>("/system-settings/")
  );
}

export async function getReports(): Promise<Report[]> {
  return apiFetch<Report[]>("/reports");
}

export async function generateReport(params: {
  date_from: string;
  date_to: string;
}): Promise<Report> {
  return apiFetch<Report>("/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

export async function getSystemLogs(): Promise<SystemLogsResponse> {
  return parseSystemLogsResponse(await apiFetch<unknown>("/system/logs"));
}

export async function deleteUser(userId: string): Promise<void> {
  await apiRequest(`/users/${userId}`, {
    method: "DELETE",
  });
}

export async function changePassword(input: {
  current_password: string;
  new_password: string;
}): Promise<User> {
  return apiFetch<User>("/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function getSchools(): Promise<School[]> {
  return parseSchoolList(await apiFetch<unknown>("/schools"));
}

export async function createSchool(name: string): Promise<School> {
  return parseSchool(
    await apiFetch<unknown>("/schools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    })
  );
}

export async function updateSchool(
  schoolId: string,
  input: { name?: string; is_active?: boolean }
): Promise<School> {
  const endpoint = `/schools/${encodeURIComponent(schoolId)}`;
  return parseSchool(
    await apiFetch<unknown>(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    endpoint
  );
}

// --- Device Wi-Fi ---

function wifiPath(deviceId: string, rest = ""): string {
  return `/devices/${encodeURIComponent(deviceId)}/wifi${rest}`;
}

export async function getDeviceWifi(deviceId: string): Promise<DeviceWifi> {
  const endpoint = wifiPath(deviceId);
  const value = await apiFetch<unknown>(endpoint);
  if (!isRecord(value) || !isRecord(value.current) || !Array.isArray(value.networks)) {
    throw new ApiContractError(endpoint, "does not match the Wi-Fi schema");
  }
  return value as unknown as DeviceWifi;
}

function wifiCommand(endpoint: string, method: string, body?: unknown): Promise<WifiCommand> {
  return apiFetch<WifiCommand>(endpoint, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
}

export function addWifiNetwork(
  deviceId: string,
  body: { ssid: string; password?: string; priority?: number }
): Promise<WifiCommand> {
  return wifiCommand(wifiPath(deviceId, "/networks"), "POST", body);
}

export function updateWifiNetwork(
  deviceId: string,
  ssid: string,
  body: { password?: string | null; priority?: number }
): Promise<WifiCommand> {
  return wifiCommand(wifiPath(deviceId, `/networks/${encodeURIComponent(ssid)}`), "PATCH", body);
}

export function removeWifiNetwork(deviceId: string, ssid: string): Promise<WifiCommand> {
  return wifiCommand(wifiPath(deviceId, `/networks/${encodeURIComponent(ssid)}`), "DELETE");
}

export function scanWifiNetworks(deviceId: string): Promise<WifiCommand> {
  return wifiCommand(wifiPath(deviceId, "/scan"), "POST");
}

export function connectWifiNetwork(deviceId: string, ssid: string): Promise<WifiCommand> {
  return wifiCommand(wifiPath(deviceId, "/connect"), "POST", { ssid });
}

// ── Dashboard analytics (docs/room_risk.md) ──

export function getRoomRisk(query: string): Promise<RoomRiskResponse> {
  return apiFetch<RoomRiskResponse>(`/alerts/analytics/room-risk?${query}`);
}

export function getTopWords(query: string): Promise<TopWordsResponse> {
  return apiFetch<TopWordsResponse>(`/alerts/analytics/top-words?${query}`);
}

export async function getMyNotificationSettings(): Promise<MyNotificationSettings> {
  return parseMyNotificationSettings(await apiFetch<unknown>("/me/notification-settings"));
}

export async function updateMyNotificationSettings(
  update: Partial<MyNotificationSettings>
): Promise<MyNotificationSettings> {
  return parseMyNotificationSettings(
    await apiFetch<unknown>("/me/notification-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    })
  );
}

/** Admins only on the backend. */
export function getNotificationWarnings(): Promise<NotificationWarning[]> {
  return apiFetch<NotificationWarning[]>("/classrooms/notification-warnings");
}

// ── Reports (C5, docs/reports.md) ──

export function getReportSummary(query: string): Promise<ReportSummary> {
  return apiFetch<ReportSummary>(`/reports/summary?${query}`);
}

/** The PDF or Excel file, with the bearer token; `disposition` carries the server filename when readable. */
export async function downloadReportFile(
  query: string,
  format: ReportFormat
): Promise<{ blob: Blob; disposition: string | null }> {
  const res = await apiRequest(reportExportPath(query, format));
  return { blob: await res.blob(), disposition: res.headers.get("Content-Disposition") };
}

// ---- Account emails (public: no session, no 401 redirect) ----

async function publicAuthPost(path: string, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(0, "Unable to connect to the EchoSense service.");
  }
  const value = await readResponseBody(res);
  if (!res.ok) {
    const detail = isRecord(value) ? value.detail : undefined;
    const retryAfter = Number(res.headers.get("retry-after"));
    throw new ApiError(
      res.status,
      responseErrorMessage(res.status, value),
      errorCodeOf(detail),
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null
    );
  }
  return value;
}

/** Public self-signup with a school code; 202 means "check your email". */
export function signup(payload: SignupPayload): Promise<unknown> {
  return publicAuthPost("/auth/signup", payload);
}

/** status: "pending_approval" (self-signup, waits for an administrator) or "active". */
export async function verifyEmail(token: string): Promise<VerifyEmailResult> {
  const value = await publicAuthPost("/auth/verify-email", { token });
  if (!isRecord(value)) return { status: null, message: null };
  return {
    status: typeof value.status === "string" ? value.status : null,
    message: typeof value.message === "string" ? value.message : null,
  };
}

export function requestPasswordReset(email: string): Promise<unknown> {
  return publicAuthPost("/auth/forgot-password", { email });
}

export function resetPasswordWithToken(token: string, newPassword: string): Promise<unknown> {
  return publicAuthPost("/auth/reset-password", { token, new_password: newPassword });
}

export async function resendWelcomeEmail(userId: string): Promise<void> {
  await apiRequest(`/admin/users/${encodeURIComponent(userId)}/resend-welcome`, { method: "POST" });
}

// ---- In-app notifications ----

export async function getNotifications(params: {
  unreadOnly?: boolean;
  limit: number;
  offset: number;
}): Promise<NotificationPage> {
  const query = new URLSearchParams({ limit: String(params.limit), offset: String(params.offset) });
  if (params.unreadOnly) query.set("unread_only", "true");
  return parseNotificationPage(await apiFetch<unknown>(`/notifications?${query}`));
}

export async function getUnreadNotificationCount(): Promise<number> {
  return parseUnreadCount(await apiFetch<unknown>("/notifications/unread-count"));
}

export async function setNotificationRead(id: string, isRead: boolean): Promise<void> {
  await apiRequest(`/notifications/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_read: isRead }),
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest("/notifications/read-all", { method: "POST" });
}
