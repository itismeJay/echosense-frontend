// Self-signup with a school code, email verification and admin approval.
// Mirrors the backend's SignupRequest, ApproveUserRequest and RejectUserRequest.
import { passwordRuleChecks } from "./password-policy.ts";

export const FULL_NAME_MAX_LENGTH = 120;
export const REJECT_REASON_MAX_LENGTH = 300;

export interface SignupForm {
  fullName: string;
  email: string;
  password: string;
  schoolCode: string;
}

export interface SignupPayload {
  full_name: string;
  email: string;
  password: string;
  school_code: string;
}

export type SignupField = "fullName" | "email" | "password" | "schoolCode";

/** Collapses whitespace like the backend; blank means no name. */
export function normalizeFullName(value: string): string {
  return value.split(/\s+/).filter(Boolean).join(" ");
}

/** The school code as people type it: spaces and dashes dropped, upper case. */
export function normalizeSchoolCode(value: string): string {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function buildSignupPayload(
  form: SignupForm
): { payload: SignupPayload } | { error: string; field: SignupField } {
  const fullName = normalizeFullName(form.fullName);
  if (!fullName) return { error: "Enter your full name.", field: "fullName" };
  if (fullName.length > FULL_NAME_MAX_LENGTH) {
    return { error: `Your name can be at most ${FULL_NAME_MAX_LENGTH} characters.`, field: "fullName" };
  }
  const email = form.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(email)) {
    return { error: "Enter a valid email address.", field: "email" };
  }
  if (!passwordRuleChecks(form.password).every((rule) => rule.met)) {
    return { error: "Choose a password that meets every rule under the field.", field: "password" };
  }
  const schoolCode = normalizeSchoolCode(form.schoolCode);
  if (!schoolCode) return { error: "Enter the school code your school gave you.", field: "schoolCode" };
  return { payload: { full_name: fullName, email, password: form.password, school_code: schoolCode } };
}

/** "about 5 minutes" from a Retry-After header in seconds. */
export function retryAfterText(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "a while";
  const minutes = Math.ceil(seconds / 60);
  if (minutes <= 1) return "a minute";
  if (minutes < 60) return `about ${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "about an hour" : `about ${hours} hours`;
}

/** POST /auth/signup failures in words the person can act on. */
export function signupErrorMessage(
  status: number,
  code: string | null,
  message: string,
  retryAfterSeconds: number | null = null
): { text: string; field?: SignupField } {
  const c = code?.toUpperCase() ?? "";
  if (c === "SIGNUP_INVALID") {
    return { text: "That school code didn't work. Check it with your school administrator.", field: "schoolCode" };
  }
  if (c === "WEAK_PASSWORD") {
    return { text: "That password is too weak. Use at least 8 characters with a letter and a number.", field: "password" };
  }
  if (status === 429) return { text: `Too many sign-up attempts. Try again in ${retryAfterText(retryAfterSeconds)}.` };
  if (status === 422) {
    if (/email/i.test(message)) return { text: "Enter a valid email address.", field: "email" };
    if (/full_name|name/i.test(message)) return { text: "Enter your full name.", field: "fullName" };
    return { text: "Check the details you entered, then try again." };
  }
  if (status === 0) return { text: "EchoSense couldn't be reached. Check the internet connection, then try again." };
  return { text: "Your sign-up didn't go through. Try again." };
}

/** The name to show for a person: their full name, or their email. */
export function displayName(person: { full_name?: string | null; email: string }): string {
  const name = person.full_name?.trim();
  return name ? name : person.email;
}

/** Two letters for the avatar: from the full name, else from the email's local part. */
export function initialsOf(person: { full_name?: string | null; email: string }): string {
  const words = normalizeFullName(person.full_name ?? "").split(" ").filter(Boolean);
  if (words.length > 0) {
    const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
    return letters.toUpperCase();
  }
  const local = person.email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : local.slice(0, 2);
  return letters.toUpperCase();
}

/** Looks up display names by email (for records that carry only an email). */
export function nameByEmail(
  people: ReadonlyArray<{ full_name?: string | null; email: string }>
): (email: string | null | undefined) => string | null {
  const names = new Map<string, string>();
  for (const person of people) {
    const name = person.full_name?.trim();
    if (name) names.set(person.email.toLowerCase(), name);
  }
  return (email) => (email ? names.get(email.toLowerCase()) ?? null : null);
}

export type ApproveRole = "teacher" | "counselor";

export const APPROVE_ROLE_OPTIONS: ReadonlyArray<{ value: ApproveRole; label: string }> = [
  { value: "teacher", label: "Teacher: gets alerts for their classrooms" },
  { value: "counselor", label: "Guidance counselor: sees the whole school" },
];

/** POST /users/{id}/approve body: classrooms only for teachers. */
export function buildApprovePayload(
  role: ApproveRole,
  classroomIds: readonly string[]
): { role: ApproveRole; classroom_ids: string[] } {
  return { role, classroom_ids: role === "teacher" ? [...classroomIds] : [] };
}

/** POST /users/{id}/reject body: the reason only when one was written. */
export function buildRejectPayload(reason: string): { reason?: string } {
  const trimmed = normalizeFullName(reason).slice(0, REJECT_REASON_MAX_LENGTH);
  return trimmed ? { reason: trimmed } : {};
}

export function reviewSignupErrorMessage(status: number, code: string | null): string {
  const c = code?.toUpperCase() ?? "";
  if (c === "EMAIL_NOT_VERIFIED") return "They haven't verified their email yet. Approve them once they have.";
  if (c === "NOT_PENDING") return "Someone already decided on this sign-up. The list has been refreshed.";
  if (status === 404) return "This sign-up no longer exists. The list has been refreshed.";
  if (status === 403) return "Your account can't review this sign-up.";
  if (status === 422) return "Pick classrooms of this school that are in use, then try again.";
  return "That didn't go through. Try again.";
}

export type PeopleTab = "people" | "pending";

export function peopleTabFrom(search: string): PeopleTab {
  return new URLSearchParams(search).get("tab") === "pending" ? "pending" : "people";
}

/** Join code shown in two halves for reading aloud: "ABCD EFGH". */
export function formatJoinCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}
