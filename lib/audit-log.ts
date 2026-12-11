import { humanize, roleLabel } from "./labels.ts";
import type {
  AuditLog,
  AuditLogFilters,
  AuditLogListResponse,
  AuditLogStatus,
} from "./types";

export class ApiContractError extends Error {
  public readonly endpoint: string;

  constructor(endpoint: string, message: string) {
    super(`Invalid response from ${endpoint}: ${message}`);
    this.endpoint = endpoint;
    this.name = "ApiContractError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNullableString(
  entry: Record<string, unknown>,
  field: string,
  index: number
): string | null {
  const value = entry[field];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new ApiContractError(
      "/audit-logs",
      `items[${index}].${field} must be a string or null`
    );
  }
  return value;
}

function parseAuditLog(entry: unknown, index: number): AuditLog {
  const endpoint = "/audit-logs";
  if (!isRecord(entry)) {
    throw new ApiContractError(endpoint, `items[${index}] is not an object`);
  }

  if (
    typeof entry.id !== "string" ||
    typeof entry.action_done !== "string" ||
    typeof entry.affected_item_type !== "string"
  ) {
    throw new ApiContractError(
      endpoint,
      `items[${index}] is missing a valid id, action_done, or affected_item_type`
    );
  }

  const rawStatus = entry.result;
  if (
    rawStatus !== undefined &&
    rawStatus !== null &&
    rawStatus !== "SUCCESS" &&
    rawStatus !== "FAILURE"
  ) {
    throw new ApiContractError(
      endpoint,
      `items[${index}].result must be SUCCESS, FAILURE, or null`
    );
  }

  const rawMetadata = entry.extra_details;
  if (
    rawMetadata !== undefined &&
    rawMetadata !== null &&
    !isRecord(rawMetadata)
  ) {
    throw new ApiContractError(
      endpoint,
      `items[${index}].extra_details must be an object or null`
    );
  }

  return {
    id: entry.id,
    done_at: readNullableString(entry, "done_at", index),
    done_by_user_id: readNullableString(entry, "done_by_user_id", index),
    done_by_email: readNullableString(entry, "done_by_email", index),
    done_by_role: readNullableString(entry, "done_by_role", index),
    done_by_full_name: readNullableString(entry, "done_by_full_name", index),
    action_done: entry.action_done,
    affected_item_type: entry.affected_item_type,
    affected_item_id: readNullableString(entry, "affected_item_id", index),
    affected_item_name: readNullableString(entry, "affected_item_name", index),
    result: (rawStatus ?? null) as AuditLogStatus | null,
    details: readNullableString(entry, "details", index),
    ip_address: readNullableString(entry, "ip_address", index),
    browser_or_app: readNullableString(entry, "browser_or_app", index),
    request_id: readNullableString(entry, "request_id", index),
    extra_details: (rawMetadata ?? null) as Record<string, unknown> | null,
    saved_at: readNullableString(entry, "saved_at", index),
  };
}

export function parseAuditLogListResponse(
  value: unknown
): AuditLogListResponse {
  const endpoint = "/audit-logs";
  if (!isRecord(value)) {
    throw new ApiContractError(endpoint, "expected a paginated object");
  }
  if (!Array.isArray(value.items)) {
    throw new ApiContractError(endpoint, "items must be an array");
  }

  const paginationFields = [
    "page",
    "page_size",
    "total",
    "total_pages",
  ] as const;
  for (const field of paginationFields) {
    const fieldValue = value[field];
    const minimum = field === "page" || field === "page_size" ? 1 : 0;
    if (
      typeof fieldValue !== "number" ||
      !Number.isInteger(fieldValue) ||
      fieldValue < minimum
    ) {
      throw new ApiContractError(
        endpoint,
        `${field} must be an integer greater than or equal to ${minimum}`
      );
    }
  }

  return {
    items: value.items.map(parseAuditLog),
    page: value.page as number,
    page_size: value.page_size as number,
    total: value.total as number,
    total_pages: value.total_pages as number,
  };
}

export const DEFAULT_AUDIT_FILTERS: AuditLogFilters = {
  page: 1,
  page_size: 25,
  search: "",
  done_by_email: "",
  done_by_role: "",
  action_done: "",
  affected_item_type: "",
  result: "",
  date_from: "",
  date_to: "",
  sort_order: "desc",
};

// Every action in one tense (past), so the log reads the same way throughout.
const ACTION_LABELS: Record<string, string> = {
  LOGIN: "Signed in",
  LOGIN_FAILED: "Failed to sign in",
  LOGOUT: "Signed out",
  CREATE_USER: "Added a person",
  UPDATE_USER: "Updated a person",
  DELETE_USER: "Removed a person",
  RESET_PASSWORD: "Reset a password",
  CHANGE_PASSWORD: "Changed password",
  CHANGE_PASSWORD_FAILED: "Failed to change password",
  ASSIGN_TEACHER_CLASSROOMS: "Changed a teacher's rooms",
  CHANGE_USER_ROLE: "Changed a role",
  ADD_MONITORED_TERM: "Added a monitored word",
  UPDATE_MONITORED_TERM: "Updated a monitored word",
  DELETE_MONITORED_TERM: "Deleted a monitored word",
  UPDATE_SETTINGS: "Updated settings",
  UPDATE_SCHOOL_SETTINGS: "Updated school settings",
  GENERATE_REPORT: "Generated a report",
  TRIGGER_OTA_PUSH: "Sent a software update",
  EXPORT_AUDIT_LOGS: "Downloaded the activity log",
  REGISTER_EDGE_DEVICE: "Added a device",
  UPDATE_EDGE_DEVICE: "Updated a device",
  ASSIGN_EDGE_DEVICE: "Assigned a device",
  UNASSIGN_EDGE_DEVICE: "Unassigned a device",
  ENABLE_EDGE_DEVICE: "Turned on a device",
  DISABLE_EDGE_DEVICE: "Turned off a device",
  ROTATE_EDGE_DEVICE_KEY: "Changed a device key",
  PROVISION_EDGE_DEVICE: "Prepared a device",
  CLAIM_EDGE_DEVICE: "Set up a device",
  ACTIVATE_EDGE_DEVICE: "Activated a device",
  MOVE_EDGE_DEVICE: "Moved a device",
  REMOVE_EDGE_DEVICE: "Removed a device",
  RESET_EDGE_DEVICE: "Reset a device",
  ADD_WIFI_NETWORK: "Added a Wi-Fi network",
  UPDATE_WIFI_NETWORK: "Updated a Wi-Fi network",
  REMOVE_WIFI_NETWORK: "Removed a Wi-Fi network",
  CONNECT_WIFI_NETWORK: "Connected to Wi-Fi",
  SCAN_WIFI_NETWORKS: "Scanned for Wi-Fi",
  CREATE_CLASSROOM: "Added a classroom",
  UPDATE_CLASSROOM: "Updated a classroom",
  CREATE_SCHOOL: "Added a school",
  UPDATE_SCHOOL: "Updated a school",
  REVIEW_ALERT: "Handled an alert",
  ADD_SCHOOL_TERM: "Added a school word",
  DELETE_SCHOOL_TERM: "Deleted a school word",
  DISABLE_GLOBAL_TERM: "Turned off a word",
  ENABLE_GLOBAL_TERM: "Turned on a word",
  PERMISSION_DENIED: "Was denied access",
};

const SENSITIVE_METADATA_KEY =
  /(password|token|authorization|cookie|secret|api[_-]?key|credential)/i;

export function formatAuditAction(action: string): string {
  const normalized = action.trim().replace(/[\s-]+/g, "_").toUpperCase();
  if (ACTION_LABELS[normalized]) return ACTION_LABELS[normalized];

  return humanize(normalized);
}

/** The affected item's name, or null when it only repeats the item type ("School settings"). */
export function auditItemName(typeLabel: string, name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return norm(trimmed) === norm(typeLabel) ? null : trimmed;
}

export function formatAuditRole(role: string | null): string {
  return roleLabel(role);
}

export function sanitizeAuditMetadata(
  value: unknown,
  depth = 0
): unknown {
  if (depth > 6) return "[Truncated]";
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditMetadata(item, depth + 1));
  }
  if (typeof value !== "object") return String(value);

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
      key,
      SENSITIVE_METADATA_KEY.test(key)
        ? "[REDACTED]"
        : sanitizeAuditMetadata(entry, depth + 1),
    ])
  );
}

export function auditFiltersFromSearchParams(
  params: { get(name: string): string | null }
): AuditLogFilters {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("page_size"));
  const sortOrder = params.get("sort_order");

  return {
    ...DEFAULT_AUDIT_FILTERS,
    page: Number.isInteger(page) && page > 0 ? page : 1,
    page_size: [10, 25, 50].includes(pageSize) ? pageSize : 25,
    search: params.get("search") ?? "",
    done_by_email: params.get("done_by_email") ?? "",
    done_by_role: params.get("done_by_role") ?? "",
    action_done: params.get("action_done") ?? "",
    affected_item_type: params.get("affected_item_type") ?? "",
    result:
      params.get("result") === "SUCCESS" ||
      params.get("result") === "FAILURE"
        ? (params.get("result") as "SUCCESS" | "FAILURE")
        : "",
    date_from: params.get("date_from") ?? "",
    date_to: params.get("date_to") ?? "",
    sort_order: sortOrder === "asc" ? "asc" : "desc",
  };
}

export function auditFiltersToSearchParams(
  filters: AuditLogFilters
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.page !== 1) params.set("page", String(filters.page));
  if (filters.page_size !== 25) {
    params.set("page_size", String(filters.page_size));
  }
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.done_by_email) params.set("done_by_email", filters.done_by_email);
  if (filters.done_by_role) params.set("done_by_role", filters.done_by_role);
  if (filters.action_done) params.set("action_done", filters.action_done);
  if (filters.affected_item_type) params.set("affected_item_type", filters.affected_item_type);
  if (filters.result) params.set("result", filters.result);
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  if (filters.sort_order !== "desc") {
    params.set("sort_order", filters.sort_order);
  }
  return params;
}

export function auditFiltersToApiSearchParams(
  filters: AuditLogFilters,
  options: { includePagination?: boolean } = {}
): URLSearchParams {
  const params = new URLSearchParams();
  if (options.includePagination !== false) {
    params.set("page", String(filters.page));
    params.set("page_size", String(filters.page_size));
  }
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.done_by_email.trim()) {
    params.set("done_by_email", filters.done_by_email.trim());
  }
  if (filters.done_by_role) params.set("done_by_role", filters.done_by_role);
  if (filters.action_done.trim()) params.set("action_done", filters.action_done.trim());
  if (filters.affected_item_type.trim()) params.set("affected_item_type", filters.affected_item_type.trim());
  if (filters.result) params.set("result", filters.result);
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  params.set("sort_order", filters.sort_order);
  return params;
}
