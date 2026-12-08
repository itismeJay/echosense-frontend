import test from "node:test";
import assert from "node:assert/strict";
import {
  badgeLabel,
  notificationHref,
  notificationKind,
  parseNotification,
  parseNotificationPage,
  parseUnreadCount,
} from "../lib/notification-feed.ts";
import { isDeadLink, linkErrorMessage, tokenFromSearch } from "../lib/account-links.ts";
import { passwordRuleChecks } from "../lib/password-policy.ts";

const row = {
  id: 7,
  type: "alert_medium",
  title: "Medium alert in Grade 6 Rizal",
  body: "Possible teasing",
  link: "/alerts/42",
  alert_id: 42,
  severity: "MEDIUM",
  action_needed: false,
  is_read: false,
  created_at: "2026-12-07T09:00:00Z",
};

test("parses a notification row and a page", () => {
  assert.deepEqual(parseNotification(row), { ...row, id: "7", severity: "medium" });
  assert.equal(parseNotification({ id: 2, created_at: "2026-12-07T09:00:00Z" }).severity, null);
  assert.equal(parseNotification({ id: 1 }), null);
  const page = parseNotificationPage({ items: [row, { bad: true }], total: 3, unread_count: 2 });
  assert.equal(page.items.length, 1);
  assert.equal(page.unread_count, 2);
  assert.throws(() => parseNotificationPage({}));
  assert.equal(parseUnreadCount({ count: 5 }), 5);
  assert.equal(parseUnreadCount({ count: -1 }), 0);
});

test("badge caps at 99+ and hides at zero", () => {
  assert.equal(badgeLabel(0), "");
  assert.equal(badgeLabel(7), "7");
  assert.equal(badgeLabel(99), "99");
  assert.equal(badgeLabel(100), "99+");
});

test("urgency comes from severity and action_needed, not the title", () => {
  const n = (over) => ({ type: "alert_new", severity: null, action_needed: false, ...over });
  assert.equal(notificationKind(n({ severity: "high" })), "urgent");
  assert.equal(notificationKind(n({ severity: "medium", action_needed: true })), "urgent");
  assert.equal(notificationKind(n({ severity: "medium" })), "alert");
  assert.equal(notificationKind({ ...n({ severity: "medium" }), title: "High alert in Library" }), "alert");
  assert.equal(notificationKind(n({ type: "password_changed" })), "account");
  assert.equal(notificationKind(n({ type: "classrooms_changed" })), "system");
});

test("links stay on this site", () => {
  const item = parseNotification(row);
  assert.equal(notificationHref(item, "http://localhost:3000"), "/alerts/42");
  assert.equal(
    notificationHref({ ...item, link: "http://localhost:3000/alerts/9?x=1" }, "http://localhost:3000"),
    "/alerts/9?x=1"
  );
  assert.equal(notificationHref({ ...item, link: "https://evil.test/x" }, "http://localhost:3000"), "/alerts/42");
  assert.equal(notificationHref({ ...item, link: "//evil.test" , alert_id: null }, "http://localhost:3000"), null);
});

test("emailed-link errors say what to do next", () => {
  assert.match(linkErrorMessage("activation", "TOKEN_EXPIRED"), /resend your welcome email/);
  assert.match(linkErrorMessage("reset", "TOKEN_USED"), /already been used/);
  assert.equal(isDeadLink("TOKEN_USED"), true);
  assert.equal(isDeadLink("WEAK_PASSWORD"), false);
  assert.equal(tokenFromSearch("?token=abc"), "abc");
  assert.equal(tokenFromSearch("?token="), null);
});

test("password rules tick as they are met", () => {
  assert.deepEqual(passwordRuleChecks("abc").map((r) => r.met), [false, true, false, true]);
  assert.ok(passwordRuleChecks("Classroom42").every((r) => r.met));
});
