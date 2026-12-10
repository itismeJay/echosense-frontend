"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import NewPasswordFields, { passwordReady } from "@/components/account/NewPasswordFields";
import StatusMessage from "@/components/account/StatusMessage";
import { Button, ButtonLink, FormError } from "@/components/ui";
import { ApiError, resetPasswordWithToken } from "@/lib/api";
import { isDeadLink, linkErrorMessage, tokenFromSearch } from "@/lib/account-links";

export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [deadLink, setDeadLink] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setToken(tokenFromSearch(window.location.search)), 0);
    return () => clearTimeout(timer);
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token) return;
    if (!passwordReady(password, confirm)) {
      setError(password !== confirm ? "The passwords don't match." : "The new password doesn't meet every rule yet.");
      return;
    }
    setError("");
    setPending(true);
    try {
      await resetPasswordWithToken(token, password);
      setDone(true);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : null;
      if (isDeadLink(code)) {
        setDeadLink(linkErrorMessage("reset", code));
      } else {
        const fallback =
          caught instanceof ApiError && caught.status === 0
            ? "EchoSense couldn't be reached. Check the internet connection, then try again."
            : caught instanceof ApiError && caught.status !== 500
              ? caught.message
              : undefined;
        setError(linkErrorMessage("reset", code, fallback));
      }
    } finally {
      setPending(false);
    }
  }

  const missing = token === null;

  return (
    <AuthShell
      title="Choose a new password"
      description="Use a password you don't use anywhere else."
      footer={
        !done && (
          <Link href="/login" className="inline-flex min-h-11 items-center text-body font-medium text-link underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        )
      }
    >
      {done ? (
        <div className="grid gap-6">
          <StatusMessage tone="success" title="Your password was changed">
            Sign in with your new password. Any other devices that were signed in need the new one too.
          </StatusMessage>
          <ButtonLink href="/login" variant="primary" icon={LogIn} className="w-full">
            Go to sign in
          </ButtonLink>
        </div>
      ) : missing || deadLink ? (
        <div className="grid gap-6">
          <StatusMessage tone="error" title="This link can't be used">
            {deadLink || linkErrorMessage("reset", "TOKEN_INVALID")}
          </StatusMessage>
          <ButtonLink href="/forgot-password" variant="primary" className="w-full">
            Request a new link
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-5" noValidate>
          <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          {error && <FormError id="reset-error">{error}</FormError>}
          <Button type="submit" variant="primary" pending={pending} disabled={token === undefined} className="w-full">
            {pending ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
