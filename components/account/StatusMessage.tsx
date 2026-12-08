import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

/** The result panel on the emailed-link pages: working, done or a problem. */
export default function StatusMessage({
  tone,
  title,
  children,
}: {
  tone: "pending" | "success" | "error";
  title: string;
  children?: ReactNode;
}) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Loader2;
  const style =
    tone === "success"
      ? "border-ok/40 bg-ok-bg text-ok"
      : tone === "error"
        ? "border-danger/40 bg-danger-bg text-danger"
        : "border-line bg-surface text-muted";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`animate-pop-in flex items-start gap-3 rounded-panel border p-4 ${style}`}>
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone === "pending" ? "animate-spin" : ""}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{title}</p>
        {children && <div className="mt-1 text-body text-muted">{children}</div>}
      </div>
    </div>
  );
}
