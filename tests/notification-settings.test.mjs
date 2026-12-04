import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  HIGH_OFF_CONFIRM,
  MY_NOTIFICATION_OPTIONS,
  needsConfirm,
  parseMyNotificationSettings,
} from "../lib/notification-settings.ts";
import { warningText } from "../lib/dashboard.ts";

test("my notifications: three switches with plain wording", () => {
  assert.deepEqual(
    MY_NOTIFICATION_OPTIONS.map((option) => [option.key, option.label, option.hint]),
    [
      ["notify_low", "Low", "Minor words, no target"],
      ["notify_medium", "Medium", "Insults aimed at someone"],
      ["notify_high", "High", "Threats, self-harm, serious cases"],
    ]
  );
});

test("only turning High off asks for confirmation", () => {
  assert.equal(needsConfirm("notify_high", false), true);
  assert.equal(needsConfirm("notify_high", true), false);
  assert.equal(needsConfirm("notify_medium", false), false);
  assert.equal(needsConfirm("notify_low", false), false);
  assert.equal(HIGH_OFF_CONFIRM, "You won't be notified of threats or serious cases. Turn off anyway?");
});

test("parses /me/notification-settings and rejects a bad shape", () => {
  assert.deepEqual(
    parseMyNotificationSettings({ notify_low: false, notify_medium: true, notify_high: true, extra: 1 }),
    { notify_low: false, notify_medium: true, notify_high: true }
  );
  assert.throws(() => parseMyNotificationSettings({ notify_low: false, notify_medium: true }));
  assert.throws(() => parseMyNotificationSettings(null));
});

test("the school-level push levels control is gone", async () => {
  const school = await readFile(new URL("../lib/school-settings.ts", import.meta.url), "utf8");
  const page = await readFile(new URL("../components/settings/NotificationsSettings.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(school + page, /push_levels|PUSH_LEVEL/);
});

test("warnings box names a classroom nobody is notified of threats for", () => {
  assert.equal(
    warningText({ type: "classroom_without_high_notifications", classroom_name: "Classroom 2", message: "x" }),
    "Classroom 2: nobody will be notified of threats"
  );
  assert.equal(warningText({ type: "school_without_counselor", message: "No counselor" }), "No counselor");
});

test("api uses GET and PATCH /me/notification-settings", async () => {
  const api = await readFile(new URL("../lib/api.ts", import.meta.url), "utf8");
  assert.match(api, /apiFetch<unknown>\("\/me\/notification-settings"\)/);
  assert.match(api, /"\/me\/notification-settings", \{\s*method: "PATCH"/);
});
