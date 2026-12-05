import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import {
  DEFAULT_THEME,
  THEME_DEVICE_KEY,
  THEME_INIT_SCRIPT,
  parseThemePreference,
  readThemePreference,
  resolveTheme,
  themeStorageKey,
  userIdFromToken,
  writeThemePreference,
} from "../lib/theme.ts";

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
};
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const tokenFor = (sub) => `${b64({ alg: "HS256" })}.${b64({ sub, role: "staff" })}.sig`;

test("defaults to System and ignores junk values", () => {
  assert.equal(DEFAULT_THEME, "system");
  assert.equal(parseThemePreference(null), "system");
  assert.equal(parseThemePreference("purple"), "system");
  assert.equal(readThemePreference(memoryStorage(), "u1"), "system");
});

test("System follows the device; Light and Dark are fixed", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("remembered per user on this browser", () => {
  const storage = memoryStorage();
  writeThemePreference(storage, "teacher-1", "dark");
  writeThemePreference(storage, "counselor-2", "light");
  assert.equal(readThemePreference(storage, "teacher-1"), "dark");
  assert.equal(readThemePreference(storage, "counselor-2"), "light");
  assert.equal(storage.getItem(themeStorageKey("teacher-1")), "dark");
  // The login page (no user) uses the last choice made on this browser.
  assert.equal(readThemePreference(storage, null), "light");
  assert.equal(storage.getItem(THEME_DEVICE_KEY), "light");
});

test("a user with no saved choice falls back to the browser's last choice", () => {
  const storage = memoryStorage({ [THEME_DEVICE_KEY]: "dark" });
  assert.equal(readThemePreference(storage, "new-user"), "dark");
});

test("reads the user id from the session token", () => {
  assert.equal(userIdFromToken(tokenFor("abc-123")), "abc-123");
  assert.equal(userIdFromToken("not-a-token"), null);
  assert.equal(userIdFromToken(null), null);
});

function runInitScript({ cookie = "", storage = {}, systemDark = false }) {
  const classes = new Set();
  const root = {
    classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
    style: {},
  };
  const local = memoryStorage(storage);
  vm.runInNewContext(THEME_INIT_SCRIPT, {
    document: { cookie, documentElement: root },
    localStorage: local,
    matchMedia: () => ({ matches: systemDark }),
    atob: (value) => Buffer.from(value, "base64").toString("binary"),
  });
  return { dark: classes.has("dark"), scheme: root.style.colorScheme };
}

test("pre-paint script applies the signed-in user's saved theme", () => {
  const cookie = `other=1; echosense_token=${tokenFor("teacher-1")}`;
  assert.deepEqual(
    runInitScript({ cookie, storage: { [themeStorageKey("teacher-1")]: "dark" } }),
    { dark: true, scheme: "dark" }
  );
  assert.deepEqual(
    runInitScript({ cookie, storage: { [themeStorageKey("teacher-1")]: "light" }, systemDark: true }),
    { dark: false, scheme: "light" }
  );
});

test("pre-paint script defaults to System", () => {
  assert.deepEqual(runInitScript({ systemDark: true }), { dark: true, scheme: "dark" });
  assert.deepEqual(runInitScript({ systemDark: false }), { dark: false, scheme: "light" });
});

test("root layout runs the script in <head> and the app no longer uses next-themes", async () => {
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /<head>[\s\S]*THEME_INIT_SCRIPT[\s\S]*<\/head>/);
  const provider = await readFile(new URL("../lib/theme-provider.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(provider, /next-themes/);
});
