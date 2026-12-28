// UI preferences of Dynamic mode. They are not personal data and not a session:
// "which interaction mode do I like" and "which role am I looking at". Storage can be disabled
// (private windows, blocked site data), so every read and write is wrapped in try/catch
// and the app works without it.

export const UI_KEY = "wozu.ui";
export const ROLE_KEY = "wozu.mobile.role";

// Classic: pages, header, lists and forms. Dynamic: video-first and role-first, under /m.
// Both use the same design system and API layer; only the interaction differs.
export type UiVersion = "classic" | "dynamic";
export type Role = "seeker" | "employer";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The choice then lasts only until the next page load. */
  }
}

/** The stored mode, or null when the visitor never chose (the default is Classic). */
export function readUiVersion(): UiVersion | null {
  const value = read(UI_KEY);
  // Step 1 stored "mobile" for what is now Dynamic mode: read it once as "dynamic" and
  // rewrite it, so the old value never comes back.
  if (value === "mobile") {
    write(UI_KEY, "dynamic");
    return "dynamic";
  }
  return value === "classic" || value === "dynamic" ? value : null;
}

export function writeUiVersion(version: UiVersion) {
  write(UI_KEY, version);
}

/** The role the Dynamic mode tabs show. One account can be both; this is UI state only. */
export function readRole(): Role {
  return read(ROLE_KEY) === "employer" ? "employer" : "seeker";
}

export function writeRole(role: Role) {
  write(ROLE_KEY, role);
}

export function isRole(value: string | undefined): value is Role {
  return value === "seeker" || value === "employer";
}

/** Where a role lands after login, and the first tab of its shell. */
export function roleHome(role: Role) {
  return role === "employer" ? "/m/employer/hr" : "/m/seeker/jobs";
}
