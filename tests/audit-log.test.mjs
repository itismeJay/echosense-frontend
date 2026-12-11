import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiContractError,
  auditFiltersFromSearchParams,
  auditFiltersToApiSearchParams,
  auditFiltersToSearchParams,
  DEFAULT_AUDIT_FILTERS,
  formatAuditAction,
  parseAuditLogListResponse,
  sanitizeAuditMetadata,
} from "../lib/audit-log.ts";
import { formatTimestamp } from "../lib/format.ts";

const AUDIT_RECORD = {
  id: "7",
  done_at: "2026-07-27T10:42:00Z",
  done_by_user_id: "10",
  done_by_email: "admin@school.edu",
  done_by_role: "admin",
  done_by_full_name: "Maria Santos",
  action_done: "UPDATE_SETTINGS",
  affected_item_type: "Detection Settings",
  affected_item_id: "settings-1",
  affected_item_name: "Confidence Threshold",
  result: "SUCCESS",
  details: "Changed confidence threshold.",
  ip_address: "127.0.0.1",
  browser_or_app: "Mozilla/5.0",
  request_id: "request-7",
  extra_details: { previous: 0.8, current: 0.85 },
  saved_at: "2026-07-27T10:42:00Z",
};

const AUDIT_PAGE = {
  items: [AUDIT_RECORD],
  page: 1,
  page_size: 25,
  total: 1,
  total_pages: 1,
};

test("parses the deployed paginated audit response", () => {
  const page = parseAuditLogListResponse(AUDIT_PAGE);

  assert.equal(page.items[0].id, "7");
  assert.equal(page.items[0].done_at, AUDIT_RECORD.done_at);
  assert.equal(page.items[0].done_by_role, "admin");
  assert.equal(page.items[0].done_by_full_name, "Maria Santos");
  assert.equal(page.items[0].result, "SUCCESS");
  assert.equal(page.total, 1);
  assert.equal(page.total_pages, 1);
});

test("accepts nullable legacy fields from the deployed schema", () => {
  const page = parseAuditLogListResponse({
    ...AUDIT_PAGE,
    items: [
      {
        id: "8",
        action_done: "LOGIN_FAILED",
        affected_item_type: "Authentication",
        done_at: null,
        result: null,
        extra_details: {},
      },
    ],
  });

  assert.equal(page.items[0].done_at, null);
  assert.equal(page.items[0].done_by_email, null);
  assert.equal(page.items[0].done_by_full_name, null);
  assert.equal(page.items[0].result, null);
});

test("rejects the old raw-array audit response", () => {
  assert.throws(
    () => parseAuditLogListResponse([AUDIT_RECORD]),
    ApiContractError
  );
});

test("rejects malformed pagination and audit records", () => {
  assert.throws(
    () => parseAuditLogListResponse({ ...AUDIT_PAGE, total: "1" }),
    ApiContractError
  );
  assert.throws(
    () =>
      parseAuditLogListResponse({
        ...AUDIT_PAGE,
        items: [{ ...AUDIT_RECORD, result: "UNKNOWN" }],
      }),
    ApiContractError
  );
});

test("invalid and missing timestamps never throw", () => {
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...values) => warnings.push(values);

  try {
    assert.equal(
      formatTimestamp("not-a-date", {
        recordId: "audit-7",
        field: "done_at",
      }),
      "Invalid timestamp"
    );
    assert.equal(
      formatTimestamp(null, {
        recordId: "audit-8",
        field: "done_at",
      }),
      "Time unavailable"
    );
    assert.equal(warnings.length, 2);
    assert.equal(warnings[0][1].recordId, "audit-7");
  } finally {
    console.warn = originalWarn;
  }
});

test("formats stable action values without changing filter values", () => {
  assert.equal(formatAuditAction("LOGIN_FAILED"), "Failed to sign in");
  assert.equal(formatAuditAction("CREATE_USER"), "Added a person");
  assert.equal(
    formatAuditAction("Updated System Settings"),
    "Updated system settings"
  );
});

test("redacts sensitive metadata recursively", () => {
  const safe = sanitizeAuditMetadata({
    change: "updated",
    password: "do-not-show",
    nested: {
      access_token: "do-not-show",
      api_key: "do-not-show",
      visible: true,
    },
  });

  assert.deepEqual(safe, {
    change: "updated",
    password: "[REDACTED]",
    nested: {
      access_token: "[REDACTED]",
      api_key: "[REDACTED]",
      visible: true,
    },
  });
});

test("serializes every backend filter and pagination field", () => {
  const filters = {
    ...DEFAULT_AUDIT_FILTERS,
    page: 2,
    page_size: 50,
    search: "login",
    done_by_email: "admin@school.edu",
    done_by_role: "admin",
    action_done: "LOGIN",
    affected_item_type: "Authentication",
    result: "SUCCESS",
    date_from: "2026-07-01",
    date_to: "2026-07-31",
    sort_order: "asc",
  };
  const params = auditFiltersToApiSearchParams(filters);

  assert.equal(params.get("page"), "2");
  assert.equal(params.get("page_size"), "50");
  assert.equal(params.get("search"), "login");
  assert.equal(params.get("done_by_email"), "admin@school.edu");
  assert.equal(params.get("done_by_role"), "admin");
  assert.equal(params.get("action_done"), "LOGIN");
  assert.equal(params.get("affected_item_type"), "Authentication");
  assert.equal(params.get("result"), "SUCCESS");
  assert.equal(params.get("date_from"), "2026-07-01");
  assert.equal(params.get("date_to"), "2026-07-31");
  assert.equal(params.get("sort_order"), "asc");

  const exportParams = auditFiltersToApiSearchParams(filters, {
    includePagination: false,
  });
  assert.equal(exportParams.has("page"), false);
  assert.equal(exportParams.has("page_size"), false);
  assert.equal(exportParams.get("result"), "SUCCESS");
});

test("preserves all shareable audit filters in the URL", () => {
  const params = auditFiltersToSearchParams({
    ...DEFAULT_AUDIT_FILTERS,
    page: 2,
    done_by_role: "admin",
    result: "FAILURE",
  });
  const restored = auditFiltersFromSearchParams(params);

  assert.equal(restored.page, 2);
  assert.equal(restored.done_by_role, "admin");
  assert.equal(restored.result, "FAILURE");
});

test("activity log uses one tense and drops names that repeat the item", async () => {
  const { auditItemName, formatAuditAction } = await import("../lib/audit-log.ts");
  assert.equal(formatAuditAction("UPDATE_SCHOOL_SETTINGS"), "Updated school settings");
  assert.equal(formatAuditAction("GENERATE_REPORT"), "Generated a report");
  assert.equal(auditItemName("School settings", "School settings"), null);
  assert.equal(auditItemName("Classroom", "Room 4"), "Room 4");
});
