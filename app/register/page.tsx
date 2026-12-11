"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import StatusMessage from "@/components/account/StatusMessage";
import { Button, FormError, hintClass, inputClass, labelClass } from "@/components/ui";
import { ApiError, signup } from "@/lib/api";
import { passwordRuleChecks } from "@/lib/password-policy";
import { FULL_NAME_MAX_LENGTH, buildSignupPayload, signupErrorMessage, type SignupField } from "@/lib/signup";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ text: string; field?: SignupField } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const rules = passwordRuleChecks(password);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const built = buildSignupPayload({ fullName, email, password, schoolCode });
    if ("error" in built) {
      setError({ text: built.error, field: built.field });
      return;
    }
    setError(null);
    setPending(true);
    try {
      await signup(built.payload);
      setSentTo(built.payload.email);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? signupErrorMessage(caught.status, caught.code, caught.message, caught.retryAfter)
          : signupErrorMessage(0, null, "")
      );
    } finally {
      setPending(false);
    }
  }

  const invalid = (field: SignupField) => (error?.field === field ? true : undefined);
  const describedBy = (field: SignupField, extra?: string) =>
    [extra, error?.field === field ? "register-error" : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <AuthShell
      title={sentTo ? "Check your email" : "Create an account"}
      description={
        sentTo ? undefined : "For teachers and counselors. Your school administrator gives you the school code and approves your account."
      }
      footer={
        <p className="text-body text-muted">
          Already have an account?{" "}
          <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-link underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      {sentTo ? (
        <StatusMessage tone="success" title="Verify your email">
          If {sentTo} can sign up, a link to verify it is on its way. Open it within 24 hours. Then an administrator at
          your school approves your account, and we email you when you can sign in. Didn&apos;t get it? Check spam, or{" "}
          <button type="button" onClick={() => setSentTo(null)} className="font-medium text-link underline underline-offset-2">
            try again
          </button>
          .
        </StatusMessage>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          <div>
            <label htmlFor="full-name" className={labelClass}>
              Full name
            </label>
            <input
              id="full-name"
              required
              autoComplete="name"
              autoFocus
              maxLength={FULL_NAME_MAX_LENGTH}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              aria-invalid={invalid("fullName")}
              aria-describedby={describedBy("fullName")}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={invalid("email")}
              aria-describedby={describedBy("email")}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={invalid("password")}
                aria-describedby={describedBy("password", "password-rules")}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute bottom-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
            <ul id="password-rules" className="mt-2 grid gap-1 text-small" aria-label="Password rules">
              {rules.map((rule) => (
                <li key={rule.label} className={`flex items-center gap-2 ${rule.met ? "text-ok" : "text-muted"}`}>
                  {rule.met ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>
                    {rule.label}
                    <span className="sr-only">{rule.met ? " (done)" : " (not yet)"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <label htmlFor="school-code" className={labelClass}>
              School code
            </label>
            <input
              id="school-code"
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={64}
              value={schoolCode}
              onChange={(event) => setSchoolCode(event.target.value)}
              aria-invalid={invalid("schoolCode")}
              aria-describedby={describedBy("schoolCode", "school-code-hint")}
              className={`${inputClass} num uppercase tracking-wider`}
            />
            <p id="school-code-hint" className={hintClass}>
              8 letters and numbers, such as ABCD 2345. Ask your school administrator for it.
            </p>
          </div>
          {error && <FormError id="register-error">{error.text}</FormError>}
          <Button type="submit" variant="primary" pending={pending} className="w-full">
            {pending ? "Creating account…" : "Create account"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
