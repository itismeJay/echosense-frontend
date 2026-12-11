"use client";

import { useEffect, useRef, useState } from "react";
import { LogIn } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import StatusMessage from "@/components/account/StatusMessage";
import { ButtonLink } from "@/components/ui";
import { ApiError, verifyEmail } from "@/lib/api";
import type { VerifyEmailResult } from "@/lib/types";
import { linkErrorMessage, tokenFromSearch, verifiedCopy, type LinkKind } from "@/lib/account-links";

type State = { kind: "pending" } | { kind: "success"; result: VerifyEmailResult } | { kind: "error"; message: string };

/**
 * Opens an emailed verification link. /activate (admin-created accounts) and
 * /verify-email (self-signups) use the same single-use token; the backend's answer
 * says which one it was, so either page handles both.
 */
export default function VerifyEmailView({ kind }: { kind: Extract<LinkKind, "activation" | "signup"> }) {
  const [state, setState] = useState<State>({ kind: "pending" });
  const started = useRef(false);

  useEffect(() => {
    // The token is single-use: verify once, even under Strict Mode's double effect.
    if (started.current) return;
    started.current = true;
    const token = tokenFromSearch(window.location.search);
    if (!token) {
      const timer = setTimeout(() => setState({ kind: "error", message: linkErrorMessage(kind, "TOKEN_INVALID") }), 0);
      return () => clearTimeout(timer);
    }
    verifyEmail(token)
      .then((result) => setState({ kind: "success", result }))
      .catch((error: unknown) => {
        const code = error instanceof ApiError ? error.code : null;
        const fallback =
          error instanceof ApiError && error.status === 0 ? "EchoSense couldn't be reached. Check the internet connection, then reload this page." : undefined;
        setState({ kind: "error", message: linkErrorMessage(kind, code, fallback) });
      });
  }, [kind]);

  const copy = state.kind === "success" ? verifiedCopy(kind, state.result) : null;

  return (
    <AuthShell
      title={kind === "signup" ? "Verify your email" : "Activate your account"}
      description="Confirming your email address for EchoSense."
    >
      <div className="grid gap-6">
        {state.kind === "pending" && <StatusMessage tone="pending" title="Checking your link…" />}
        {copy && (
          <StatusMessage tone="success" title={copy.title}>
            {copy.body}
          </StatusMessage>
        )}
        {state.kind === "error" && <StatusMessage tone="error" title="This link didn't work">{state.message}</StatusMessage>}
        {state.kind !== "pending" && (
          <ButtonLink href="/login" variant={state.kind === "success" ? "primary" : "secondary"} icon={LogIn} className="w-full">
            Go to sign in
          </ButtonLink>
        )}
      </div>
    </AuthShell>
  );
}
