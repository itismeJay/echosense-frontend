"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import Menu from "@/components/ui/Menu";
import { useTheme } from "@/lib/theme-provider";
import { THEME_LABELS, THEME_PREFERENCES, type ThemePreference } from "@/lib/theme";

const ICONS = { light: Sun, dark: Moon, system: Monitor } as const;

/** Top-bar theme menu: Light, Dark or System. */
export default function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const Current = ICONS[theme];
  return (
    <Menu
      label={`Theme: ${THEME_LABELS[theme]}`}
      triggerClassName={
        className ??
        "flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted transition-colors hover:bg-surface hover:text-ink"
      }
      trigger={<Current className="h-[18px] w-[18px]" aria-hidden="true" />}
      items={[
        { kind: "label", label: <span className="text-small text-muted">Theme</span> },
        ...THEME_PREFERENCES.map((option: ThemePreference) => {
          const Icon = option === theme ? Check : ICONS[option];
          return {
            kind: "action" as const,
            label: option === theme ? `${THEME_LABELS[option]} (selected)` : THEME_LABELS[option],
            onSelect: () => setTheme(option),
            icon: <Icon className="h-4 w-4" aria-hidden="true" />,
          };
        }),
      ]}
    />
  );
}

/** Settings > Appearance: the same three choices as a radio group. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <fieldset>
      <legend className="text-body font-medium text-ink">Theme</legend>
      <p className="mt-1 text-small text-muted">
        System follows your computer or phone setting. Saved for your account on this browser.
      </p>
      <div role="radiogroup" aria-label="Theme" className="mt-3 inline-flex rounded-control border border-line-strong p-1">
        {THEME_PREFERENCES.map((option) => {
          const Icon = ICONS[option];
          const selected = option === theme;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(option)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-tag px-4 text-body font-medium transition-colors ${
                selected ? "bg-ink text-bg" : "text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {THEME_LABELS[option]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
