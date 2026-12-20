import { ApiError, WAF_BLOCKED_CODE } from "../api/client";

/** The translated sentence for a WAF block. A key, so it follows a language switch. */
export const WAF_MESSAGE_KEY = "common:wafBlocked";

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * True when the proxy's WAF (ModSecurity, INF-11) refused the request. api/client turns
 * its HTML 403 into ApiError code "waf_blocked"; the auth gateway (AuthError) keeps that
 * code in its payload as { error: { code } }.
 */
export function isWafBlocked(error: unknown): boolean {
  if (error instanceof ApiError) return error.code === WAF_BLOCKED_CODE;
  if (!record(error) || !record(error.payload)) return false;
  const body = error.payload.error;
  return record(body) && body.code === WAF_BLOCKED_CODE;
}

/**
 * The message key a failed save shows: the WAF sentence when the WAF refused the text,
 * otherwise the form's own fallback. Every form that sends user text uses this, so a
 * blocked save never reads as a generic "not saved" or as an unrelated 403 message.
 */
export function saveErrorKey(error: unknown, fallback: string): string {
  return isWafBlocked(error) ? WAF_MESSAGE_KEY : fallback;
}
