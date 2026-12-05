"use client";

import { useState } from "react";
import { Button, FormError, Panel, inputClass, labelClass } from "@/components/ui";
import { riskThresholdsProblem, type RiskThresholds } from "@/lib/school-settings";
import { SettingsLoadError, SettingsLoading, useSchoolSettings } from "./shared";

/** Room risk levels (admins and counselors): points per 7 days for Watch and Action needed. */
export default function RiskThresholdsSettings() {
  const { settings, loadError, load, save } = useSchoolSettings();

  if (loadError) return <SettingsLoadError onRetry={() => void load()} />;
  if (!settings) return <SettingsLoading label="Loading room risk levels" />;
  return <RiskForm key={settings.updated_at ?? ""} current={settings.risk_thresholds} save={save} />;
}

function RiskForm({
  current,
  save,
}: {
  current: RiskThresholds;
  save: ReturnType<typeof useSchoolSettings>["save"];
}) {
  const [watch, setWatch] = useState(String(current.watch));
  const [action, setAction] = useState(String(current.action_needed));
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const changed = watch !== String(current.watch) || action !== String(current.action_needed);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = riskThresholdsProblem(watch, action);
    setProblem(found);
    if (found) return;
    setPending(true);
    await save({ risk_thresholds: { watch: Number(watch), action_needed: Number(action) } }, "Room risk levels saved");
    setPending(false);
  };

  return (
    <Panel
      title="Room risk levels"
      description="Each alert adds points to its room: High = 3, Medium = 2, Low = 1 point. Points are counted per 7 days."
      bodyClassName="px-4 py-4 sm:px-5"
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { id: "risk-watch", label: "Watch from", value: watch, set: setWatch },
            { id: "risk-action", label: "Action needed from", value: action, set: setAction },
          ].map((field) => (
            <div key={field.id}>
              <label htmlFor={field.id} className={labelClass}>
                {field.label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={field.id}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={field.value}
                  aria-invalid={problem !== null}
                  aria-describedby={problem ? "risk-problem" : undefined}
                  onChange={(e) => {
                    field.set(e.target.value);
                    setProblem(null);
                  }}
                  className={`${inputClass} num w-28`}
                />
                <span className="mt-1.5 text-body text-muted">points</span>
              </div>
            </div>
          ))}
        </div>
        {problem && <FormError id="risk-problem">{problem}</FormError>}
        <Button type="submit" variant="primary" pending={pending} disabled={!changed}>
          Save
        </Button>
      </form>
    </Panel>
  );
}
