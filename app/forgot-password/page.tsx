"use client";

import Link from "next/link";
import { useState } from "react";
import AuthShell from "@/components/AuthShell";
import StatusMessage from "@/components/account/StatusMessage";
import { Button, FormError, inputClass, labelClass } from "@/components/ui";
import { ApiError, requestPasswordReset } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (caught) {
      // The backend answers the same for every address; only a network or rate problem lands here.
      setError(
        caught instanceof ApiError && caught.status === 429
          ? "Too many requests. Wait a few minutes, then try again."
          : caught instanceof ApiError && caught.status === 0
            ? "EchoSense couldn't be reached. Check the internet connection, then try again."
            : "The request didn't go through. Try again."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      description="Enter the email you sign in with. We'll send a link to choose a new password."
      footer={
        <Link href="/login" className="inline-flex min-h-11 items-center text-body font-medium text-link underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <StatusMessage tone="success" title="Check your email">
          If that email belongs to an EchoSense account, a link to reset the password was sent. It expires soon, so use it
          today. Didn&apos;t get it? Check spam, or{" "}
          <button type="button" onClick={() => setSent(false)} className="font-medium text-link underline underline-offset-2">
            send it again
          </button>
          .
        </StatusMessage>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-5">
          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-describedby={error ? "forgot-error" : undefined}
              className={inputClass}
            />
          </div>
          {error && <FormError id="forgot-error">{error}</FormError>}
          <Button type="submit" variant="primary" pending={pending} className="w-full">
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
