import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildApprovePayload,
  buildRejectPayload,
  buildSignupPayload,
  displayName,
  formatJoinCode,
  initialsOf,
  nameByEmail,
  normalizeSchoolCode,
  retryAfterText,
  reviewSignupErrorMessage,
  signupErrorMessage,
} from "../lib/signup.ts";
import { decideProxy, homePathFor } from "../lib/access.ts";
import { classifyForbiddenDetail, handleForbiddenDetail, loginNoticeMessage } from "../lib/session-errors.ts";
import { linkErrorMessage, verifiedCopy } from "../lib/account-links.ts";
import { notificationHref, notificationKind } from "../lib/notification-feed.ts";
import { buildNewUserPayload } from "../lib/user-admin.ts";
import { LEGACY_REDIRECTS } from "../lib/legacy-routes.ts";

const readSource = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const form = (over = {}) => ({
  fullName: "  Maria   Santos ",
  email: " Maria@School.TEST ",
  password: "classroom7",
  schoolCode: "abcd-2345 ",
  ...over,
});

test("signup payload matches POST /auth/signup and normalizes like the backend", () => {
  assert.deepEqual(buildSignupPayload(form()), {
    payload: { full_name: "Maria Santos", email: "maria@school.test", password: "classroom7", school_code: "ABCD2345" },
  });
  assert.equal(normalizeSchoolCode(" ab cd-23 45"), "ABCD2345");
});

test("signup form names the field that needs fixing", () => {
  assert.equal(buildSignupPayload(form({ fullName: "   " })).field, "fullName");
  assert.equal(buildSignupPayload(form({ fullName: "x".repeat(121) })).field, "fullName");
  assert.equal(buildSignupPayload(form({ email: "maria" })).field, "email");
  assert.equal(buildSignupPayload(form({ password: "short1" })).field, "password");
  assert.equal(buildSignupPayload(form({ password: "lettersonly" })).field, "password");
  assert.equal(buildSignupPayload(form({ schoolCode: " - " })).field, "schoolCode");
});

test("signup errors are plain and point at the field", () => {
  assert.equal(signupErrorMessage(400, "SIGNUP_INVALID", "").field, "schoolCode");
  assert.equal(signupErrorMessage(400, "WEAK_PASSWORD", "").field, "password");
  assert.match(signupErrorMessage(429, null, "", 300).text, /about 5 minutes/);
  assert.equal(signupErrorMessage(422, null, "email must be a valid email address").field, "email");
  assert.match(signupErrorMessage(0, null, "").text, /couldn't be reached/);
  assert.equal(retryAfterText(null), "a while");
  assert.equal(retryAfterText(3600), "about an hour");
});

test("approve and reject bodies match the backend", () => {
  assert.deepEqual(buildApprovePayload("teacher", ["r1", "r2"]), { role: "teacher", classroom_ids: ["r1", "r2"] });
  // The backend refuses classroom_ids for counselors.
  assert.deepEqual(buildApprovePayload("counselor", ["r1"]), { role: "counselor", classroom_ids: [] });
  assert.deepEqual(buildRejectPayload("   "), {});
  assert.deepEqual(buildRejectPayload(" Not  on staff "), { reason: "Not on staff" });
  assert.equal(buildRejectPayload("x".repeat(400)).reason.length, 300);
  assert.match(reviewSignupErrorMessage(409, "EMAIL_NOT_VERIFIED"), /verified their email/);
  assert.match(reviewSignupErrorMessage(409, "NOT_PENDING"), /already decided/);
});

test("names fall back to the email everywhere", () => {
  assert.equal(displayName({ full_name: "Maria Santos", email: "m@s.test" }), "Maria Santos");
  assert.equal(displayName({ full_name: "  ", email: "m@s.test" }), "m@s.test");
  assert.equal(displayName({ email: "m@s.test" }), "m@s.test");
  assert.equal(initialsOf({ full_name: "Maria de la Santos", email: "x@y.z" }), "MS");
  assert.equal(initialsOf({ full_name: null, email: "juan.cruz@y.z" }), "JC");
  const lookup = nameByEmail([{ email: "M@S.test", full_name: "Maria" }, { email: "x@s.test", full_name: null }]);
  assert.equal(lookup("m@s.test"), "Maria");
  assert.equal(lookup("x@s.test"), null);
  assert.equal(lookup(null), null);
});

test("Add person sends full_name only when one was typed", () => {
  const base = { email: "t@s.test", role: "staff", schoolId: "" };
  assert.deepEqual(buildNewUserPayload({ ...base, fullName: " Ana  Reyes " }, false).payload, {
    email: "t@s.test",
    full_name: "Ana Reyes",
    role: "staff",
    is_super_admin: false,
  });
  assert.equal("full_name" in buildNewUserPayload({ ...base, fullName: "  " }, false).payload, false);
  assert.ok("error" in buildNewUserPayload({ ...base, fullName: "x".repeat(121) }, false));
});

test("a pending account only ever reaches the waiting screen", () => {
  const decide = (pathname, jwtRole) => decideProxy({ pathname, jwtRole, hadToken: Boolean(jwtRole), mustChangePassword: false });
  for (const page of ["/overview", "/alerts", "/people", "/login", "/settings"]) {
    assert.deepEqual(decide(page, "pending"), { kind: "redirect", to: "/waiting-approval", clearToken: false }, page);
  }
  assert.deepEqual(decide("/waiting-approval", "pending"), { kind: "next", clearToken: false });
  assert.deepEqual(decide("/waiting-approval", "staff"), { kind: "redirect", to: "/overview", clearToken: false });
  assert.equal(decide("/waiting-approval", null).to, "/login");
  assert.equal(homePathFor(null, "pending_approval"), "/waiting-approval");
  assert.equal(homePathFor("admin", "active"), "/overview");
});

test("approval_pending 403s go to the waiting screen once; account_rejected signs out", () => {
  const run = (detail, pathname = "/overview") => {
    const calls = [];
    const kind = handleForbiddenDetail(detail, {
      pathname,
      clearToken: () => calls.push("clear"),
      setPasswordChangeFlag: () => undefined,
      navigate: (to) => calls.push(to),
    });
    return { kind, calls };
  };
  assert.deepEqual(run("approval_pending"), { kind: "approval_pending", calls: ["/waiting-approval"] });
  // No navigation loop on the waiting screen itself.
  assert.deepEqual(run("approval_pending", "/waiting-approval").calls, []);
  assert.deepEqual(run("account_rejected"), { kind: "account_rejected", calls: ["clear", "/login?notice=account_rejected"] });
  assert.equal(classifyForbiddenDetail({ code: "ACCOUNT_REJECTED", message: "x" }), "account_rejected");
  assert.match(loginNoticeMessage("?notice=account_rejected"), /not approved/);
});

test("verify-email wording for self-signups and admin-created accounts", () => {
  const approval = "Your email is verified. An administrator at your school must approve your account before you can use EchoSense.";
  assert.equal(verifiedCopy("signup", approval).body, approval);
  assert.match(verifiedCopy("activation", approval).title, /Waiting for approval/);
  assert.match(verifiedCopy("signup", "Your account is active. Sign in with the temporary password from your email.").body, /temporary password/);
  assert.match(verifiedCopy("activation", null).body, /temporary password/);
  assert.match(linkErrorMessage("signup", "TOKEN_EXPIRED"), /Sign up again/);
  assert.doesNotMatch(linkErrorMessage("signup", "TOKEN_INVALID"), /welcome email/);
});

test("signup_pending notifications open People > Waiting for approval", () => {
  const item = { link: "/users?tab=pending", alert_id: null, type: "signup_pending" };
  assert.equal(notificationHref(item), "/people/pending");
  assert.equal(notificationHref({ ...item, link: "https://app.test/users?tab=pending" }, "https://app.test"), "/people/pending");
  assert.equal(notificationHref({ ...item, link: "/users" }), "/users");
  assert.equal(notificationKind(item), "account");
  assert.ok(LEGACY_REDIRECTS.some((r) => r.source === "/users" && r.destination === "/people/pending" && r.has));
});

test("pages exist and the waiting screen makes no data calls", async () => {
  const login = await readSource("app/login/page.tsx");
  assert.match(login, /href="\/register"/);
  assert.match(login, /Create an account/);
  const waiting = await readSource("app/waiting-approval/page.tsx");
  assert.doesNotMatch(waiting, /from "@\/lib\/api"/);
  assert.doesNotMatch(waiting, /setInterval/);
  assert.match(waiting, /Sign out/);
  const proxy = await readSource("proxy.ts");
  assert.match(proxy, /"\/waiting-approval"/);
  for (const page of ["app/register/page.tsx", "app/verify-email/page.tsx", "app/(app)/people/pending/page.tsx"]) {
    assert.ok(await readSource(page));
  }
  assert.equal(formatJoinCode("ABCD2345"), "ABCD 2345");
});
