import i18n from "../../i18n";
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { AccountSettings, ForgotPassword, ResetPassword } from "./AccountPages";
import { accountApi } from "./api";
import {
  ApiError,
  clearTokens,
  setTokens,
  getAccessToken,
} from "../../api/client";
let root: Root;
let container: HTMLDivElement;
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  clearTokens();
  await i18n.changeLanguage("en");
  localStorage.removeItem("wozu_language");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function render(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/settings", element: <AccountSettings /> },
      { path: "/forgot-password", element: <ForgotPassword /> },
      { path: "/reset-password", element: <ResetPassword /> },
      { path: "/login", element: <p>Sign in</p> },
    ],
    { initialEntries: [path] },
  );
  await act(() => root.render(<RouterProvider router={router} />));
  return router;
}
async function fill(name: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  await act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function submit() {
  await act(() =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
}
test("missing reset token never presents a password submission", async () => {
  await render("/reset-password");
  expect(container.querySelector("form")).toBeNull();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "missing",
  );
});
test("forgot validates email and shows the same generic success", async () => {
  const forgot = vi
    .spyOn(accountApi, "forgot")
    .mockResolvedValue({ message: "anything" });
  await render("/forgot-password");
  await fill("email", "not-an-email");
  await submit();
  expect(forgot).not.toHaveBeenCalled();
  await fill("email", "person@example.com");
  await submit();
  expect(forgot).toHaveBeenCalledWith("person@example.com");
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    "If this email has an eligible account",
  );
});
test("reset requires matching passwords and redirects only after success", async () => {
  const reset = vi.spyOn(accountApi, "reset").mockResolvedValue();
  const router = await render("/reset-password?token=test-link");
  await fill("new_password", "new-password");
  await fill("confirm", "wrong");
  await submit();
  expect(reset).not.toHaveBeenCalled();
  await fill("confirm", "new-password");
  await submit();
  expect(reset).toHaveBeenCalledWith("test-link", "new-password");
  expect(router.state.location.pathname).toBe("/login");
});
test("expired reset remains on the page with a fresh-link action", async () => {
  vi.spyOn(accountApi, "reset").mockRejectedValue(
    new ApiError(400, "400", "Invalid or expired link"),
  );
  const router = await render("/reset-password?token=expired");
  await fill("new_password", "new-password");
  await fill("confirm", "new-password");
  await submit();
  expect(router.state.location.pathname).toBe("/reset-password");
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Invalid or expired link",
  );
  expect(container.querySelector('a[href="/forgot-password"]')).not.toBeNull();
});

// Sweep finding: the WAF's 403 names the filter on account forms too.
test("a password change the WAF blocks shows the security filter message", async () => {
  vi.spyOn(accountApi, "change").mockRejectedValue(
    new ApiError(403, "waf_blocked", "blocked"),
  );
  await render("/settings");
  await fill("current_password", "old-password");
  await fill("new_password", "new-password");
  await fill("confirm", "new-password");
  await submit();
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    "This text was blocked by the security filter. Please rephrase it and try again.",
  );
});

test.each(["ar", "az", "tr", "ru"])(
  "%s translates a wrong current password and keeps entered values",
  async (language) => {
    vi.spyOn(accountApi, "change").mockRejectedValue(
      new ApiError(400, "400", "Wrong current password"),
    );
    await i18n.changeLanguage(language);
    await render("/settings");
    await fill("current_password", "old-password");
    await fill("new_password", "new-password");
    await fill("confirm", "new-password");
    await submit();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      i18n.t("wrongCurrentPassword", { ns: "account" }),
    );
    expect(container.querySelector('[role="alert"]')?.textContent).not.toBe(
      "Wrong current password",
    );
    await act(() => i18n.changeLanguage("en"));
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Wrong current password",
    );
    expect(
      container.querySelector<HTMLInputElement>('[name="new_password"]')?.value,
    ).toBe("new-password");
  },
);
test("deletion requires confirmation, cancel sends nothing, failure stays visible", async () => {
  const remove = vi
    .spyOn(accountApi, "remove")
    .mockRejectedValue(new Error("offline"));
  await render("/settings");
  const button = () =>
    Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Delete account",
    )!;
  await act(() => button().click());
  expect(remove).not.toHaveBeenCalled();
  await act(() =>
    Array.from(document.querySelectorAll("button"))
      .find((b) => b.textContent === "Keep my account")!
      .click(),
  );
  expect(remove).not.toHaveBeenCalled();
  await act(() => button().click());
  await act(() =>
    Array.from(document.querySelectorAll("button"))
      .find((b) => b.textContent === "Yes, delete my account")!
      .click(),
  );
  expect(remove).toHaveBeenCalledOnce();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    "try again",
  );
});
test("400 change-password preserves tokens; 204 clears them", async () => {
  setTokens({ accessToken: "test-access", refreshToken: "test-refresh" });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Wrong current password" }), {
        status: 400,
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(
    accountApi.change("wrong", "new-password"),
  ).rejects.toMatchObject({ status: 400 });
  expect(getAccessToken()).toBe("test-access");
  await accountApi.change("correct", "new-password");
  expect(getAccessToken()).toBeNull();
  expect(fetchMock.mock.calls).toHaveLength(2);
});

test("settings changes the shared device language without submitting account forms", async () => {
  const change = vi.spyOn(accountApi, "change");
  const remove = vi.spyOn(accountApi, "remove");
  const router = await render("/settings");
  const select = container.querySelector("select")!;
  await act(() => {
    select.value = "ar";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.documentElement.lang).toBe("ar");
  expect(document.documentElement.dir).toBe("rtl");
  expect(localStorage.getItem("wozu_language")).toBe("ar");
  expect(container.querySelector("#settings-language")?.textContent).toBe(
    "اللغة",
  );
  expect(router.state.location.pathname).toBe("/settings");
  expect(change).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});
