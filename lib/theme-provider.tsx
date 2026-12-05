"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import {
  DEFAULT_THEME,
  applyResolvedTheme,
  parseThemePreference,
  readThemePreference,
  readTokenCookie,
  resolveTheme,
  userIdFromToken,
  writeThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  resolvedTheme: "light",
  setTheme: () => {},
});

const CHANGE_EVENT = "echosense:theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function currentUserId(): string | null {
  return userIdFromToken(readTokenCookie(document.cookie));
}

/** "<preference>:<resolved>", read from storage and the device setting. */
function snapshot(): string {
  const preference = readThemePreference(localStorage, currentUserId());
  return `${preference}:${resolveTheme(preference, window.matchMedia(DARK_QUERY).matches)}`;
}

// THEME_INIT_SCRIPT set the class before first paint; this keeps it in step afterwards:
// device setting changes, sign-in/out (cookie changes without a reload) and explicit choices.
function subscribe(onChange: () => void): () => void {
  let last = snapshot();
  const check = () => {
    const next = snapshot();
    if (next === last) return;
    last = next;
    applyResolvedTheme(document.documentElement, next.endsWith(":dark") ? "dark" : "light");
    onChange();
  };
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", check);
  window.addEventListener("focus", check);
  window.addEventListener("storage", check);
  window.addEventListener(CHANGE_EVENT, check);
  const timer = window.setInterval(check, 1000);
  return () => {
    media.removeEventListener("change", check);
    window.removeEventListener("focus", check);
    window.removeEventListener("storage", check);
    window.removeEventListener(CHANGE_EVENT, check);
    window.clearInterval(timer);
  };
}

export function Providers({ children }: { children: React.ReactNode }) {
  const current = useSyncExternalStore(subscribe, snapshot, () => `${DEFAULT_THEME}:light`);
  const [preference, resolved] = current.split(":");
  const theme = parseThemePreference(preference);
  const resolvedTheme: ResolvedTheme = resolved === "dark" ? "dark" : "light";

  const setTheme = useCallback((next: ThemePreference) => {
    writeThemePreference(localStorage, currentUserId(), next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
