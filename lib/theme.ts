// Light / Dark / System theme, remembered per user on this browser.
// Pure helpers (tested in tests/theme.test.mjs) plus the inline script that applies the
// saved choice before first paint, so the page never flashes the wrong theme.

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"];
export const DEFAULT_THEME: ThemePreference = "system";
export const THEME_KEY_PREFIX = "echosense.theme";
/** The last choice made on this browser; used before anyone signs in (login page). */
export const THEME_DEVICE_KEY = `${THEME_KEY_PREFIX}.device`;

export const THEME_LABELS: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export function themeStorageKey(userId: string | null | undefined): string {
  return userId ? `${THEME_KEY_PREFIX}.user.${userId}` : THEME_DEVICE_KEY;
}

export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : DEFAULT_THEME;
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/** The `sub` claim of the session JWT (no signature check: it only picks a storage key). */
export function userIdFromToken(token: string | null | undefined): string | null {
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

export function readTokenCookie(cookie: string): string | null {
  const entry = cookie.split("; ").find((row) => row.startsWith("echosense_token="));
  return entry ? entry.slice("echosense_token=".length) : null;
}

/** Saved choice: the user's own key, else the browser's last choice, else System. */
export function readThemePreference(
  storage: Pick<Storage, "getItem">,
  userId: string | null
): ThemePreference {
  try {
    const own = userId ? storage.getItem(themeStorageKey(userId)) : null;
    return parseThemePreference(own ?? storage.getItem(THEME_DEVICE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function writeThemePreference(
  storage: Pick<Storage, "setItem">,
  userId: string | null,
  preference: ThemePreference
): void {
  try {
    if (userId) storage.setItem(themeStorageKey(userId), preference);
    storage.setItem(THEME_DEVICE_KEY, preference);
  } catch {
    // Private mode or full storage: the choice still applies for this visit.
  }
}

export function applyResolvedTheme(root: HTMLElement, theme: ResolvedTheme): void {
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/**
 * Runs in <head> before the body paints. Kept self-contained (no imports) and mirrors
 * readTokenCookie / userIdFromToken / readThemePreference / resolveTheme above.
 */
export const THEME_INIT_SCRIPT = `(function(){try{
var p="${THEME_KEY_PREFIX}",d=p+".device",id=null;
var c=document.cookie.split("; ").find(function(r){return r.indexOf("echosense_token=")===0});
if(c){try{var s=JSON.parse(atob(c.slice(16).split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sub;if(typeof s==="string"&&s)id=s}catch(e){}}
var v=(id&&localStorage.getItem(p+".user."+id))||localStorage.getItem(d);
if(v!=="light"&&v!=="dark")v="system";
var t=v==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):v;
var e=document.documentElement;e.classList.toggle("dark",t==="dark");e.style.colorScheme=t;
}catch(e){}})();`;
