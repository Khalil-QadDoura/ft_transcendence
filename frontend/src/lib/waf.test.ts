import { expect, test } from "vitest";
import { ApiError } from "../api/client";
import { AuthError } from "../features/auth/gateway";
import { isWafBlocked, saveErrorKey, WAF_MESSAGE_KEY } from "./waf";

test("recognises the WAF block from the shared client and from the auth gateway", () => {
  expect(isWafBlocked(new ApiError(403, "waf_blocked", "x"))).toBe(true);
  expect(
    isWafBlocked(new AuthError(403, { error: { code: "waf_blocked" } })),
  ).toBe(true);
  expect(isWafBlocked(new ApiError(403, "403", "Forbidden"))).toBe(false);
  expect(isWafBlocked(new Error("offline"))).toBe(false);
  expect(isWafBlocked(null)).toBe(false);
});

test("a save shows the WAF key only for a WAF block", () => {
  expect(saveErrorKey(new ApiError(403, "waf_blocked", "x"), "saveError")).toBe(
    WAF_MESSAGE_KEY,
  );
  expect(saveErrorKey(new Error("offline"), "saveError")).toBe("saveError");
});
