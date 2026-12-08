// Wording for the emailed account links (/activate, /reset-password) by backend error code.

export type LinkKind = "activation" | "reset";

const ASK_ADMIN = "Ask your school administrator to resend your welcome email.";

export function linkErrorMessage(kind: LinkKind, code: string | null, fallback?: string): string {
  const c = code?.toUpperCase() ?? "";
  if (kind === "activation") {
    if (c === "TOKEN_EXPIRED") return `This activation link has expired. ${ASK_ADMIN}`;
    if (c === "TOKEN_USED") {
      return "This activation link has already been used. If you activated your account, sign in. If not, ask your school administrator to resend your welcome email.";
    }
    if (c === "TOKEN_INVALID") return `This activation link isn't valid. Check you opened the whole link from the email. ${ASK_ADMIN}`;
    return fallback || `Your account couldn't be activated. ${ASK_ADMIN}`;
  }
  if (c === "TOKEN_EXPIRED") return "This reset link has expired. Request a new one below.";
  if (c === "TOKEN_USED") return "This reset link has already been used. Request a new one if you still need to reset your password.";
  if (c === "TOKEN_INVALID") return "This reset link isn't valid. Request a new one below.";
  if (c === "WEAK_PASSWORD") return fallback || "That password is too weak. Follow the rules under the field.";
  return fallback || "Your password wasn't reset. Try again.";
}

/** Link errors that mean the token is spent: the form can't be retried. */
export function isDeadLink(code: string | null): boolean {
  return ["TOKEN_EXPIRED", "TOKEN_USED", "TOKEN_INVALID"].includes(code?.toUpperCase() ?? "");
}

export function tokenFromSearch(search: string): string | null {
  const token = new URLSearchParams(search).get("token")?.trim();
  return token ? token : null;
}
