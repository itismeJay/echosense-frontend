import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  defaultPeriodInput,
  falseAlertRateText,
  isoWeekOf,
  periodProblem,
  reportExportPath,
  reportFilename,
  reportQuery,
  scopeOptionsFor,
  weekStart,
} from "../lib/reports.ts";

const BASE = { period: "weekly", day: "2026-11-22", week: "2026-W47", month: "2026-11", from: "2026-11-03", to: "2026-11-20" };

test("period params: daily, weekly (Monday), monthly (1st), custom (from/to)", () => {
  assert.equal(reportQuery({ ...BASE, period: "daily" }, null), "period=daily&from=2026-11-22");
  assert.equal(reportQuery({ ...BASE, period: "weekly" }, null), "period=weekly&from=2026-11-16");
  assert.equal(reportQuery({ ...BASE, period: "monthly" }, null), "period=monthly&from=2026-11-01");
  assert.equal(reportQuery({ ...BASE, period: "custom" }, "room-2"), "period=custom&from=2026-11-03&to=2026-11-20&classroom_id=room-2");
});

test("ISO weeks round-trip, including year edges", () => {
  assert.equal(weekStart("2026-W01"), "2025-12-29");
  assert.equal(weekStart("2026-W53"), "2026-12-28");
  assert.equal(weekStart("bad"), null);
  assert.equal(isoWeekOf("2026-11-22"), "2026-W47");
  assert.equal(isoWeekOf("2026-11-16"), "2026-W47");
  assert.equal(isoWeekOf("2027-01-01"), "2026-W53");
  assert.equal(isoWeekOf("2025-12-29"), "2026-W01");
});

test("defaults use Manila today, and the picker is checked", () => {
  // 2026-11-22 20:00 UTC is already Nov 23 in Manila.
  const input = defaultPeriodInput(new Date("2026-11-22T20:00:00Z"));
  assert.deepEqual(input, { period: "weekly", day: "2026-11-23", week: "2026-W48", month: "2026-11", from: "2026-11-17", to: "2026-11-23" });
  assert.equal(periodProblem(input), null);
  assert.equal(periodProblem({ ...BASE, period: "custom", from: "2026-11-21" }), "The start date must be on or before the end date.");
  assert.equal(periodProblem({ ...BASE, period: "custom", to: "" }), "Choose both dates.");
  assert.equal(periodProblem({ ...BASE, period: "weekly", week: "" }), "Choose a week.");
});

test("teacher picks among own rooms; counselor and admin get Whole school first", () => {
  const rooms = [
    { classroom_id: "b", classroom_name: "Classroom 2" },
    { classroom_id: "a", classroom_name: "Classroom 1" },
  ];
  assert.deepEqual(scopeOptionsFor("staff", rooms), [
    { value: "a", label: "Classroom 1" },
    { value: "b", label: "Classroom 2" },
  ]);
  for (const role of ["counselor", "admin", "super_admin"]) {
    assert.deepEqual(scopeOptionsFor(role, rooms).map((o) => o.label), ["Whole school", "Classroom 1", "Classroom 2"]);
    assert.equal(scopeOptionsFor(role, rooms)[0].value, "");
  }
});

test("downloads call /reports/export with the format and keep the server filename", async () => {
  assert.equal(reportExportPath("period=daily&from=2026-11-22", "pdf"), "/reports/export?period=daily&from=2026-11-22&format=pdf");
  assert.equal(reportExportPath("period=monthly&from=2026-11-01", "xlsx"), "/reports/export?period=monthly&from=2026-11-01&format=xlsx");
  assert.equal(reportFilename('attachment; filename="echosense-report-classroom-2-2026-11-01-to-2026-11-30.pdf"', null, "pdf"), "echosense-report-classroom-2-2026-11-01-to-2026-11-30.pdf");
  // Header not readable (CORS): the same pattern, built from the report.
  assert.equal(
    reportFilename(null, { scope_label: "John Hopkins (all classrooms)", from: "2026-11-30T00:00:00+08:00", to: "2026-12-06T23:59:59+08:00" }, "xlsx"),
    "echosense-report-john-hopkins-all-classrooms-2026-11-30-to-2026-12-06.xlsx"
  );
  const api = await readFile(new URL("../lib/api.ts", import.meta.url), "utf8");
  assert.match(api, /apiFetch<ReportSummary>\(`\/reports\/summary\?\$\{query\}`\)/);
  assert.match(api, /await apiRequest\(reportExportPath\(query, format\)\)/);
  assert.match(api, /res\.blob\(\)/);
});

test("download name: encoded, malformed and path-like headers", () => {
  assert.equal(reportFilename("attachment; filename*=UTF-8''echosense%20report.pdf", null, "pdf"), "echosense report.pdf");
  assert.equal(reportFilename('attachment; filename="../x/report.xlsx"', null, "xlsx"), "report.xlsx");
  assert.equal(reportFilename("attachment; filename*=UTF-8''bad%E0.pdf", null, "pdf"), "bad%E0.pdf");
});

test("false alert rate: percent, or not enough reviews", () => {
  assert.equal(falseAlertRateText(0.125), "False alert rate: 13%");
  assert.equal(falseAlertRateText(0), "False alert rate: 0%");
  assert.equal(falseAlertRateText(null), "Not enough reviews yet");
});

test("report heading and summary read in plain words", async () => {
  const { reportHeading, reportSummaryText } = await import("../lib/reports.ts");
  assert.equal(reportHeading({ scope_label: "classroom 2", date_range_label: "Nov 30 - Dec 6, 2026" }), "Classroom 2, Nov 30 – Dec 6, 2026");
  assert.equal(reportHeading({ scope_label: "Whole school", date_range_label: "Nov 1-30, 2026" }), "Whole school, Nov 1–30, 2026");
  assert.equal(reportSummaryText("7 HIGH, 3 MEDIUM, 2 LOW"), "7 High, 3 Medium, 2 Low");
});
