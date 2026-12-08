"use client";

import { useEffect, useRef, useState } from "react";
import { LogIn } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import StatusMessage from "@/components/account/StatusMessage";
import { ButtonLink } from "@/components/ui";
import { ApiError, verifyEmail } from "@/lib/api";
import { linkErrorMessage, tokenFromSearch } from "@/lib/account-links";

type State = { kind: "pending" } | { kind: "success" } | { kind: "error"; message: string };

export default function ActivatePage() {
  const [state, setState] = useState<State>({ kind: "pending" });
  const started = useRef(false);

  useEffect(() => {
    // The token is single-use: verify once, even under Strict Mode's double effect.
    if (started.current) return;
    started.current = true;
    const token = tokenFromSearch(window.location.search);
    if (!token) {
      const timer = setTimeout(() => setState({ kind: "error", message: linkErrorMessage("activation", "TOKEN_INVALID") }), 0);
      return () => clearTimeout(timer);
    }
    verifyEmail(token)
      .then(() => setState({ kind: "success" }))
      .catch((error: unknown) => {
        const code = error instanceof ApiError ? error.code : null;
        const fallback =
          error instanceof ApiError && error.status === 0 ? "EchoSense couldn't be reached. Check the internet connection, then reload this page." : undefined;
        setState({ kind: "error", message: linkErrorMessage("activation", code, fallback) });
      });
  }, []);

  return (
    <AuthShell
      title="Activate your account"
      description="Confirming your email address so you can sign in to EchoSense."
    >
      <div className="grid gap-6">
        {state.kind === "pending" && <StatusMessage tone="pending" title="Activating your account…" />}
        {state.kind === "success" && (
          <StatusMessage tone="success" title="Your email is verified">
            Sign in with the temporary password from your welcome email. You&apos;ll choose your own password next.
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
