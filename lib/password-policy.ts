// Mirrors the backend rules in app/schemas/user.py (validate_new_password).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

export function newPasswordProblem(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): string | null {
  const { currentPassword, newPassword, confirmPassword } = input;
  if (newPassword.length < PASSWORD_MIN_LENGTH) {
    return `The new password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(newPassword).length > PASSWORD_MAX_BYTES) {
    return `The new password must be at most ${PASSWORD_MAX_BYTES} bytes.`;
  }
  if (!/\p{L}/u.test(newPassword) || !/\d/.test(newPassword)) {
    return "The new password needs at least one letter and one number.";
  }
  if (newPassword === currentPassword) {
    return "The new password must be different from the current password.";
  }
  if (newPassword !== confirmPassword) {
    return "The new password and confirmation do not match.";
  }
  return null;
}

/** The rules shown under a new-password field, each ticked as it is met. */
export function passwordRuleChecks(password: string): { label: string; met: boolean }[] {
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    { label: "At least one letter", met: /\p{L}/u.test(password) },
    { label: "At least one number", met: /\d/.test(password) },
    {
      label: `No longer than ${PASSWORD_MAX_BYTES} bytes`,
      met: password.length > 0 && new TextEncoder().encode(password).length <= PASSWORD_MAX_BYTES,
    },
  ];
}
