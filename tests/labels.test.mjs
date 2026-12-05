import test from "node:test";
import assert from "node:assert/strict";
import { humanize, plainLabel, roleLabel } from "../lib/labels.ts";
import { formatAuditRole } from "../lib/audit-log.ts";
import { formatDateTime, formatWhen, durationGateLabel } from "../lib/format.ts";
import { groupNavItems, navItemsFor } from "../lib/access.ts";

test("roles read as plain job titles", () => {
  assert.equal(roleLabel("staff"), "Teacher");
  assert.equal(roleLabel("counselor"), "Guidance counselor");
  assert.equal(roleLabel("admin"), "School administrator");
  assert.equal(roleLabel("super_admin"), "Platform administrator");
  assert.equal(roleLabel(null), "Role unavailable");
  assert.equal(formatAuditRole("staff"), "Teacher");
});

test("enum values and snake_case become plain words", () => {
  assert.equal(plainLabel("needs_review"), "Needs checking");
  assert.equal(plainLabel("action_needed"), "Action needed");
  assert.equal(plainLabel("classroom_teachers"), "Classroom teachers");
  assert.equal(plainLabel("SCHOOL_HOURS"), "School hours");
  assert.equal(plainLabel("deviceHeartbeat"), "Device heartbeat");
  assert.equal(plainLabel(""), "—");
  assert.equal(humanize("door-sensor_error"), "Door sensor error");
  assert.equal(durationGateLabel("some_new_gate"), "Some new gate");
});

test("dates read as 'Dec 5, 2026, 10:42 AM'", () => {
  const date = new Date(2026, 11, 5, 10, 42);
  assert.equal(formatDateTime(date), "Dec 5, 2026, 10:42 AM");
  assert.equal(formatWhen(date, new Date(2026, 11, 5, 12, 0)), "Today, 10:42 AM");
  assert.equal(formatWhen(date, new Date(2026, 11, 6, 9, 0)), "Yesterday, 10:42 AM");
  assert.equal(formatWhen(date, new Date(2026, 11, 20, 9, 0)), "Dec 5, 2026, 10:42 AM");
});

test("sidebar groups: Monitoring, School, Admin", () => {
  const sections = groupNavItems(navItemsFor("admin")).map((s) => [s.label, s.items.map((i) => i.label)]);
  assert.deepEqual(sections, [
    ["Monitoring", ["Dashboard", "Alerts", "Reports"]],
    ["School", ["Classrooms and devices", "People"]],
    ["Admin", ["Activity log", "Settings"]],
  ]);
  const teacher = groupNavItems(navItemsFor("staff")).map((s) => s.group);
  assert.deepEqual(teacher, ["monitoring", "admin"]);
});
