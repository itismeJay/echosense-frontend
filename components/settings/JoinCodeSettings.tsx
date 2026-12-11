"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, Copy, RefreshCw } from "lucide-react";
import ConfirmDialog from "@/components/multi-room/ConfirmDialog";
import { Button, ErrorState, Panel, Skeleton } from "@/components/ui";
import { getJoinCode, regenerateJoinCode } from "@/lib/api";
import { formatJoinCode } from "@/lib/signup";

/** The school code teachers and counselors type on Create an account. */
export default function JoinCodeSettings({ schoolId }: { schoolId: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setCode(await getJoinCode(schoolId));
    } catch {
      setLoadError(true);
    }
  }, [schoolId]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copying didn't work. Select the code and copy it yourself.");
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      setCode(await regenerateJoinCode(schoolId));
      setConfirming(false);
      toast.success("New school code made. The old one no longer works.");
    } catch {
      toast.error("A new code wasn't made. Try again.");
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <Panel
      title="School code"
      description="Teachers and counselors type it on Create an account. You approve each sign-up in People."
    >
      {loadError ? (
        <ErrorState title="The school code couldn't be loaded" onRetry={() => void load()}>
          Check the internet connection, then try again.
        </ErrorState>
      ) : code === null ? (
        <Skeleton className="h-11" />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="num select-all text-figure font-semibold tracking-widest text-ink" aria-label={`School code ${code.split("").join(" ")}`}>
            {formatJoinCode(code)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={copied ? Check : Copy} onClick={() => void copy()}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setConfirming(true)}>
              Make a new code
            </Button>
          </div>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title="Make a new school code?"
          description="The current code stops working right away, so share the new one with anyone who still needs to sign up. People already waiting for approval stay in the list."
          confirmLabel="Make a new code"
          tone="primary"
          pending={regenerating}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void regenerate()}
        />
      )}
    </Panel>
  );
}
