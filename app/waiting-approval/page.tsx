"use client";

import { useState } from "react";
import { Clock, LogOut, RefreshCw } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { Button } from "@/components/ui";
import { checkApproval, logout, useCurrentUserState } from "@/lib/auth";
import { displayName } from "@/lib/signup";
import { ACCOUNT_REJECTED, loginNoticeUrl } from "@/lib/session-errors";
import { clearSessionCookies } from "@/lib/session";

/**
 * A self-signup that verified their email but is not approved yet. Only /auth/me works
 * for them, so this page reads nothing else and never polls: Check again reads it once.
 */
export default function WaitingApprovalPage() {
  const { user } = useCurrentUserState();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");

  async function check() {
    setChecking(true);
    setNote("");
    const result = await checkApproval();
    if (result === "approved") {
      // The session still carries the old role: sign in again to get the new one.
      clearSessionCookies();
      window.location.href = "/login";
      return;
    }
    if (result === "rejected") {
      clearSessionCookies();
      window.location.href = loginNoticeUrl(ACCOUNT_REJECTED);
      return;
    }
    if (result === "signed_out") {
      logout();
      return;
    }
    setNote(
      result === "pending"
        ? "Not approved yet. We email you as soon as it is."
        : "EchoSense couldn't be reached. Check the internet connection, then try again."
    );
    setChecking(false);
  }

  return (
    <AuthShell
      title="Waiting for approval"
      description={user ? `Signed in as ${displayName(user)}${user.full_name ? ` (${user.email})` : ""}.` : undefined}
    >
      <div className="grid gap-6">
        <div role="status" className="flex items-start gap-3 rounded-panel border border-line bg-surface p-4">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">An administrator at your school needs to approve your account</p>
            <p className="mt-1 text-body text-muted">
              They choose whether you join as a teacher or a counselor. We email you when it&apos;s done, then you can sign
              in and see your school&apos;s alerts.
            </p>
          </div>
        </div>
        {note && (
          <p role="status" className="text-body text-muted">
            {note}
          </p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="primary" icon={RefreshCw} pending={checking} onClick={() => void check()}>
            Check again
          </Button>
          <Button icon={LogOut} onClick={logout}>
            Sign out
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
