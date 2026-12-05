import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  acknowledgedText,
  actionBannerText,
  alertListBounds,
  dashboardErrorMessage,
  dashboardKindFor,
  formatManilaDateTime,
  manilaDateKey,
  rangeFor,
  rangeQuery,
  rankRooms,
  riskReason,
  riskStyle,
  roleLabel,
  showActionBanner,
  sumLevelTotals,
  trendArrow,
  trendText,
} from "../lib/dashboard.ts";
import { parseAlertResponse } from "../lib/alert-contract.ts";
import { navItemsFor } from "../lib/access.ts";

const readSource = (relativePath) => readFile(new URL(`../${relativePath}`, import.meta.url), "utf8");

const room = (overrides = {}) => ({
  classroom_id: "r1",
  classroom_name: "Classroom 2",
  low: 1,
  medium: 1,
  high: 2,
  total: 4,
  action_needed: 0,
  acknowledged: 1,
  open: 3,
  score: 9,
  level: "normal",
  level_label: "Normal",
  watch_threshold: 10,
  action_threshold: 25,
  trend: { previous_score: 3, change: 6, change_percent: 200, direction: "up" },
  ...overrides,
});

test("risk badge colors: Normal green, Watch amber, Action needed red", () => {
  assert.equal(riskStyle("normal").tone, "ok");
  assert.match(riskStyle("normal").className, /text-ok/);
  assert.equal(riskStyle("watch").tone, "watch");
  assert.match(riskStyle("watch").className, /text-sev-medium/);
  assert.equal(riskStyle("action_needed").tone, "danger");
  assert.match(riskStyle("action_needed").className, /text-sev-high/);
  assert.equal(riskStyle("action_needed", "Action needed").label, "Action needed");
  assert.equal(riskStyle("unknown-level").tone, "ok");
});

test("risk reason and trend", () => {
  assert.equal(riskReason(room({ score: 31, level: "action_needed" })), "score 31");
  assert.equal(riskReason(room({ level: "action_needed", action_needed: 1 })), "1 serious alert flagged");
  assert.equal(riskReason(room({ level: "action_needed", action_needed: 2 })), "2 serious alerts flagged");
  assert.equal(trendText(room().trend), "vs last period: 3");
  assert.equal(trendArrow("up"), "↑");
  assert.equal(trendArrow("down"), "↓");
  assert.equal(trendArrow("same"), "→");
});

test("level totals sum every room", () => {
  const totals = sumLevelTotals([room(), room({ low: 3, medium: 0, high: 1, total: 4, action_needed: 2 })]);
  assert.deepEqual(totals, { low: 4, medium: 1, high: 3, total: 8, actionNeeded: 2 });
  assert.deepEqual(sumLevelTotals([]), { low: 0, medium: 0, high: 0, total: 0, actionNeeded: 0 });
});

test("rooms rank riskiest first", () => {
  const ranked = rankRooms([
    room({ classroom_id: "a", level: "normal", score: 9 }),
    room({ classroom_id: "b", level: "watch", score: 12 }),
    room({ classroom_id: "c", level: "action_needed", score: 5 }),
    room({ classroom_id: "d", level: "watch", score: 20 }),
  ]);
  assert.deepEqual(ranked.map((r) => r.classroom_id), ["c", "d", "b", "a"]);
});

test("take action banner shows only for open, certain, action-needed alerts", () => {
  const base = { action_needed: true, needs_review: false, status: "active" };
  assert.equal(showActionBanner(base), true);
  assert.equal(showActionBanner({ ...base, needs_review: true }), false);
  assert.equal(showActionBanner({ ...base, action_needed: false }), false);
  assert.equal(showActionBanner({ ...base, status: "resolved" }), false);
  assert.equal(showActionBanner({ ...base, status: "reviewed" }), false);
});

test("take action banner text uses the reason, room and Manila time", () => {
  const alert = { action_needed_reason: "threat", classroom_name: "Classroom 2", location: "x", created_at: "2026-12-02T03:04:05Z" };
  assert.equal(actionBannerText(alert), "Take action: threat — Classroom 2, Dec 2, 2026, 11:04 AM");
  assert.match(actionBannerText({ ...alert, action_needed_reason: null }), /^Take action: serious alert — /);
});

test("acknowledged by: plain role words and Manila time", () => {
  assert.equal(roleLabel("staff"), "Teacher");
  assert.equal(roleLabel("counselor"), "Counselor");
  assert.equal(roleLabel("admin"), "Admin");
  assert.equal(
    acknowledgedText({
      acknowledged_by: { id: 12, name: "teacher@school.example", role: "staff" },
      acknowledged_at: "2026-12-02T03:04:05Z",
    }),
    "Acknowledged by teacher@school.example (Teacher) at Dec 2, 2026, 11:04 AM"
  );
  assert.equal(acknowledgedText({ acknowledged_by: null, acknowledged_at: null }), null);
});

test("alert parser keeps action-needed and acknowledged fields", () => {
  const alert = parseAlertResponse({
    id: 7,
    severity: "high",
    location: "Classroom 2",
    status: "reviewed",
    created_at: "2026-12-02T03:00:00Z",
    action_needed: true,
    action_needed_reason: "threat",
    needs_review: false,
    acknowledged_by: { id: 12, name: "t@school.example", role: "counselor" },
    acknowledged_at: "2026-12-02T03:04:05Z",
  });
  assert.equal(alert.action_needed, true);
  assert.equal(alert.action_needed_reason, "threat");
  assert.equal(alert.needs_review, false);
  assert.deepEqual(alert.acknowledged_by, { id: 12, name: "t@school.example", role: "counselor" });
  const plain = parseAlertResponse({ id: 8, severity: "low", location: "x", status: "active", created_at: "2026-12-02T03:00:00Z" });
  assert.equal(plain.action_needed, false);
  assert.equal(plain.acknowledged_by, null);
});

test("date ranges are Manila days; this week starts Monday", () => {
  // Fri 2026-12-04 23:30 UTC = Sat 2026-12-05 07:30 in Manila.
  const now = new Date("2026-12-04T23:30:00Z");
  assert.equal(manilaDateKey(now), "2026-12-05");
  assert.deepEqual(rangeFor("this_week", now), { preset: "this_week", from: "2026-11-30", to: "2026-12-05" });
  assert.deepEqual(rangeFor("last_7_days", now), { preset: "last_7_days", from: "2026-11-29", to: "2026-12-05" });
  assert.deepEqual(rangeFor("this_month", now), { preset: "this_month", from: "2026-12-01", to: "2026-12-05" });
  assert.deepEqual(rangeFor("custom", now, { from: "2026-11-10", to: "2026-11-01" }), {
    preset: "custom",
    from: "2026-11-01",
    to: "2026-11-10",
  });
  assert.deepEqual(alertListBounds({ from: "2026-11-30", to: "2026-12-05" }), {
    date_from: "2026-11-30T00:00:00+08:00",
    date_to: "2026-12-06T00:00:00+08:00",
  });
  assert.equal(rangeQuery({ from: "2026-11-30", to: "2026-12-05" }, "r1"), "from=2026-11-30&to=2026-12-05&classroom_id=r1");
  assert.equal(formatManilaDateTime("bad"), "time unavailable");
});

test("role routing: teacher gets the classroom dashboard, counselor and admin the school one", () => {
  assert.equal(dashboardKindFor("staff"), "room");
  assert.equal(dashboardKindFor("counselor"), "school");
  assert.equal(dashboardKindFor("admin"), "school");
  for (const role of ["staff", "counselor", "admin"]) {
    assert.equal(navItemsFor(role)[0].label, "Dashboard");
    assert.equal(navItemsFor(role)[0].href, "/overview");
  }
});

test("error messages: denied rooms get a clean message, other failures a retry hint", () => {
  assert.match(dashboardErrorMessage(403).title, /isn't available to you/);
  assert.match(dashboardErrorMessage(404).title, /isn't available to you/);
  assert.match(dashboardErrorMessage(0).title, /can't load/);
});

test("dashboard pages render loading, empty and error states", async () => {
  const room = await readSource("components/dashboard/RoomDashboard.tsx");
  assert.match(room, /NO_ALERTS_IN_PERIOD = "No alerts in this period"/);
  assert.match(room, /<SectionError/);
  assert.match(room, /<LoadingRows/);
  assert.match(room, /<EmptyState title=\{NO_ALERTS_IN_PERIOD\}/);
  const teacher = await readSource("components/dashboard/TeacherDashboard.tsx");
  assert.match(teacher, /You aren't assigned to a classroom yet/);
  const page = await readSource("app/(app)/overview/page.tsx");
  assert.match(page, /dashboardKindFor\(user\.role\) === "room" \? <TeacherDashboard \/>/);
});

test("school dashboard: whole-school header, ranked room cards linking to the room view, admin-only warnings", async () => {
  const school = await readSource("components/dashboard/SchoolDashboard.tsx");
  assert.match(school, /`\$\{schoolName\}: whole school`/);
  assert.match(school, /rankRooms\(/);
  assert.match(school, /href=\{`\/overview\/room\/\$\{room\.classroom_id\}`\}/);
  assert.match(school, /useLoad\(isAdmin \? "warnings" : null/);
  assert.match(school, /Needs action across the school/);
  assert.match(school, /<EmptyState title=\{NO_ALERTS_IN_PERIOD\}/);
  assert.match(school, /<SectionError/);
  const page = await readSource("app/(app)/overview/page.tsx");
  assert.match(page, /: <SchoolDashboard \/>/);
  const roomView = await readSource("app/(app)/overview/room/[id]/page.tsx");
  assert.match(roomView, /\(viewing as \$\{viewer\}\)/);
  assert.equal(roleLabel("counselor").toLowerCase(), "counselor");
});

test("room action counts are the open action-needed alerts only", async () => {
  const { withOpenActionCounts } = await import("../lib/dashboard.ts");
  const rooms = [{ classroom_id: "a", action_needed: 5 }, { classroom_id: "b", action_needed: 2 }];
  const open = { action_needed: true, needs_review: false, status: "active" };
  const counted = withOpenActionCounts(rooms, [
    { ...open, classroom_id: "a" },
    { ...open, classroom_id: "a" },
    { ...open, classroom_id: "a", status: "resolved" },
  ]);
  assert.deepEqual(counted.map((r) => r.action_needed), [2, 0]);
});
