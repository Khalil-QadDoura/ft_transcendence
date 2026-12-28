import { GAME_RULES_PATH } from "../game/rules/paths";
import type { Role } from "./storage";

// Reused Classic screens (profile, chats, the game, the job detail…) link or navigate to
// Classic paths such as "/profile" or "/chat/7". Inside Dynamic mode MobileShell sends
// those navigations to the Dynamic screen for the same thing, so a user never falls out
// of Dynamic mode by accident. Every Classic path one of them can reach is here; the only
// way back to the Classic layout is the "Classic mode" switch in Settings.
const exact: Record<string, (role: Role) => string> = {
  "/": () => "/m",
  "/login": () => "/m/login",
  "/register": () => "/m/register",
  "/verify-email": () => "/m/verify-email",
  "/oauth/callback": () => "/m/oauth/callback",
  "/forgot-password": () => "/m/forgot-password",
  "/reset-password": () => "/m/reset-password",
  "/profile": () => "/m/profile",
  // Classic links "/settings" from the profile page: that page is the account settings.
  "/settings": () => "/m/settings/account",
  "/chat": (role) => `/m/${role}/chats`,
  "/jobs": () => "/m/seeker/jobs",
  "/applications": () => "/m/seeker/applications",
  "/videos": () => "/m/videos",
  "/company": () => "/m/company",
  "/employer/jobs": () => "/m/employer/jobs",
  "/employer/jobs/new": () => "/m/employer/jobs/new",
  "/friends": () => "/m/friends",
  "/game": () => "/m/game",
  [GAME_RULES_PATH]: () => `/m${GAME_RULES_PATH}`,
  "/status": () => "/m/status",
  "/privacy": () => "/m/privacy",
  "/terms": () => "/m/terms",
};

const patterns: [RegExp, (id: string, role: Role) => string][] = [
  [/^\/chat\/(\d+)$/, (id, role) => `/m/${role}/chats/${id}`],
  [/^\/jobs\/(\d+)$/, (id) => `/m/jobs/${id}`],
  [/^\/users\/(\d+)$/, (id) => `/m/users/${id}`],
  [/^\/employer\/jobs\/(\d+)\/edit$/, (id) => `/m/employer/jobs/${id}/edit`],
  [
    /^\/employer\/jobs\/(\d+)\/applications$/,
    (id) => `/m/employer/jobs/${id}/applications`,
  ],
  [/^\/game\/rooms\/(\d+)$/, (id) => `/m/game/rooms/${id}`],
];

/** The Dynamic path for a Classic path, or null when there is none. */
export function mobilePathFor(pathname: string, role: Role): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (Object.hasOwn(exact, path)) return exact[path](role);
  for (const [pattern, target] of patterns) {
    const match = pattern.exec(path);
    if (match) return target(match[1], role);
  }
  return null;
}

/** Navigation state that lets the "Classic mode" switch leave Dynamic mode. */
export const LEAVE_DYNAMIC = { leaveDynamic: true } as const;

export function leavesDynamic(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    (state as { leaveDynamic?: unknown }).leaveDynamic === true
  );
}
