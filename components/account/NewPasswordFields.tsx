"use client";

import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { inputClass, labelClass } from "@/components/ui";
import { passwordRuleChecks } from "@/lib/password-policy";

/** New + confirm password with show/hide and the strength rules ticked live. */
export default function NewPasswordFields({
  password,
  confirm,
  onPassword,
  onConfirm,
}: {
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const rules = passwordRuleChecks(password);
  const mismatch = confirm.length > 0 && confirm !== password;

  return (
    <div className="grid gap-5">
      <div>
        <label htmlFor="new-password" className={labelClass}>
          New password
        </label>
        <div className="relative">
          <input
            id="new-password"
            type={visible ? "text" : "password"}
            required
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(event) => onPassword(event.target.value)}
            aria-describedby="password-rules"
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            className="absolute bottom-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted hover:text-ink"
            aria-label={visible ? "Hide passwords" : "Show passwords"}
            aria-pressed={visible}
          >
            {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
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
        <label htmlFor="confirm-password" className={labelClass}>
          Confirm new password
        </label>
        <input
          id="confirm-password"
          type={visible ? "text" : "password"}
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => onConfirm(event.target.value)}
          aria-invalid={mismatch || undefined}
          aria-describedby={mismatch ? "confirm-hint" : undefined}
          className={inputClass}
        />
        {mismatch && (
          <p id="confirm-hint" className="mt-1 text-small text-danger">
            The passwords don&apos;t match yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function passwordReady(password: string, confirm: string): boolean {
  return passwordRuleChecks(password).every((rule) => rule.met) && password === confirm;
}
