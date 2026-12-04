import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  HIGH_OFF_CONFIRM,
  MY_NOTIFICATION_OPTIONS,
  needsConfirm,
  parseMyNotificationSettings,
} from "../lib/notification-settings.ts";
import { PUSH_LEVEL_OPTIONS } from "../lib/school-settings.ts";

test("my notifications: three switches with plain wording", () => {
  assert.deepEqual(
    MY_NOTIFICATION_OPTIONS.map((option) => [option.key, option.label, option.hint]),
    [
      ["notify_high", "High", "Threats, self-harm, serious cases"],
      ["notify_medium", "Medium", "Insults aimed at someone"],
      ["notify_low", "Low", "Minor words, no target (off by default)"],
    ]
  );
});

test("only turning High off asks for confirmation", () => {
  assert.equal(needsConfirm("notify_high", false), true);
  assert.equal(needsConfirm("notify_high", true), false);
  assert.equal(needsConfirm("notify_medium", false), false);
  assert.equal(needsConfirm("notify_low", false), false);
  assert.equal(
    HIGH_OFF_CONFIRM,
    "You won't be notified of threats or serious cases in your classroom. Turn off anyway?"
  );
});

test("parses /me/notification-settings and rejects a bad shape", () => {
  assert.deepEqual(
    parseMyNotificationSettings({ notify_low: false, notify_medium: true, notify_high: true, extra: 1 }),
    { notify_low: false, notify_medium: true, notify_high: true }
  );
  assert.throws(() => parseMyNotificationSettings({ notify_low: false, notify_medium: true }));
  assert.throws(() => parseMyNotificationSettings(null));
});

test("the school-level Low push switch is gone", () => {
  assert.equal(PUSH_LEVEL_OPTIONS.some((option) => option.value === "LOW"), false);
});

test("api uses GET and PATCH /me/notification-settings", async () => {
  const api = await readFile(new URL("../lib/api.ts", import.meta.url), "utf8");
  assert.match(api, /apiFetch<unknown>\("\/me\/notification-settings"\)/);
  assert.match(api, /"\/me\/notification-settings", \{\s*method: "PATCH"/);
});
