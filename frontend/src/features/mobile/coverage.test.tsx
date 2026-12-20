import { beforeEach, describe, expect, test, vi } from "vitest";
import { act } from "react";
import { WebSocketClient } from "../../api/ws";
import { mobilePathFor } from "./bridge";
import mobileCss from "./mobile.css?raw";
import { UI_KEY, ROLE_KEY } from "./storage";
import {
  api,
  click,
  company,
  container,
  dynamicRoot,
  find,
  render,
  settle,
  where,
} from "./test-helpers";

// Part of the Dynamic mode contract: every scenario a tester can run in Classic mode has a
// screen under /m, reused Classic screens never drop the user into the Classic layout, and
// the only way out is Settings › Classic mode.

beforeEach(() => {
  // The game pages open a WebSocket; the tests never connect.
  vi.spyOn(WebSocketClient.prototype, "connect").mockResolvedValue();
  vi.spyOn(WebSocketClient.prototype, "disconnect").mockImplementation(
    () => {},
  );
  Element.prototype.scrollIntoView = vi.fn();
  // Enough API for the reused screens to render their content, not an error.
  api.handler = (url) => {
    if (url.pathname === "/api/companies/me") return { body: company };
    if (url.pathname === "/api/jobs/open")
      return { body: { items: [], next_cursor: null } };
    return undefined;
  };
});

// Classic path → Dynamic twin, for the seeker and the employer role.
const bridgeTable: [string, string, string?][] = [
  ["/", "/m"],
  ["/login", "/m/login"],
  ["/register", "/m/register"],
  ["/verify-email", "/m/verify-email"],
  ["/oauth/callback", "/m/oauth/callback"],
  ["/forgot-password", "/m/forgot-password"],
  ["/reset-password", "/m/reset-password"],
  ["/profile", "/m/profile"],
  ["/settings", "/m/settings/account"],
  ["/chat", "/m/seeker/chats", "/m/employer/chats"],
  ["/chat/7", "/m/seeker/chats/7", "/m/employer/chats/7"],
  ["/jobs", "/m/seeker/jobs"],
  ["/jobs/12", "/m/jobs/12"],
  ["/applications", "/m/seeker/applications"],
  ["/videos", "/m/videos"],
  ["/users/3", "/m/users/3"],
  ["/company", "/m/company"],
  ["/employer/jobs", "/m/employer/jobs"],
  ["/employer/jobs/new", "/m/employer/jobs/new"],
  ["/employer/jobs/4/edit", "/m/employer/jobs/4/edit"],
  ["/employer/jobs/4/applications", "/m/employer/jobs/4/applications"],
  ["/friends", "/m/friends"],
  ["/game", "/m/game"],
  ["/game/rules", "/m/game/rules"],
  ["/game/rooms/9", "/m/game/rooms/9"],
  ["/status", "/m/status"],
  ["/privacy", "/m/privacy"],
  ["/terms", "/m/terms"],
];

describe("bridge: every Classic path a reused screen reaches has a /m twin", () => {
  test.each(bridgeTable)("%s → %s", (classic, seeker, employer = seeker) => {
    expect(mobilePathFor(classic, "seeker")).toBe(seeker);
    expect(mobilePathFor(classic, "employer")).toBe(employer);
    // A trailing slash is the same page.
    if (classic !== "/")
      expect(mobilePathFor(`${classic}/`, "seeker")).toBe(seeker);
  });

  test.each([
    "/m",
    "/m/seeker/jobs",
    "/dev/components",
    "/jobs/abc",
    "/game/rooms/x",
    "/constructor",
    "/toString",
    "/nowhere",
  ])("%s has no twin", (path) => {
    expect(mobilePathFor(path, "seeker")).toBeNull();
  });

  test("every twin is a real /m screen, not the /m 404", async () => {
    for (const [, seeker] of bridgeTable) {
      await render(seeker, "authenticated");
      expect(container.querySelector(dynamicRoot)).not.toBeNull();
      expect(container.textContent).not.toContain("Page not found");
    }
  });
});

const start = (next: string) =>
  `/m/start/seeker?next=${encodeURIComponent(next)}`;

// [path, where a guest ends up, where a signed-in user ends up]
const routeTable: [string, string, string][] = [
  ["/m", "/m", "/m"],
  ["/m/welcome", "/m/welcome", "/m/welcome"],
  ["/m/start/seeker", "/m/start/seeker", "/m/start/seeker"],
  ["/m/login", "/m/login", "/m/profile"],
  ["/m/register", "/m/register", "/m/profile"],
  ["/m/verify-email?token=t", "/m/verify-email", "/m/verify-email"],
  ["/m/oauth/callback", "/m/oauth/callback", "/m/oauth/callback"],
  ["/m/forgot-password", "/m/forgot-password", "/m/forgot-password"],
  ["/m/reset-password?token=t", "/m/reset-password", "/m/reset-password"],
  ["/m/seeker/jobs", "/m/seeker/jobs", "/m/seeker/jobs"],
  ["/m/jobs/3", "/m/jobs/3", "/m/jobs/3"],
  [
    "/m/seeker/applications",
    start("/m/seeker/applications"),
    "/m/seeker/applications",
  ],
  ["/m/videos", start("/m/videos"), "/m/videos"],
  ["/m/video", "/m/video", "/m/video"],
  ["/m/profile", start("/m/profile"), "/m/profile"],
  ["/m/seeker/profile", "/m/seeker/profile", "/m/seeker/profile"],
  ["/m/users/3", start("/m/users/3"), "/m/users/3"],
  ["/m/employer/hr", "/m/employer/hr", "/m/employer/hr"],
  ["/m/employer/jobs", "/m/employer/jobs", "/m/employer/jobs"],
  [
    "/m/employer/jobs/new",
    start("/m/employer/jobs/new"),
    "/m/employer/jobs/new",
  ],
  [
    "/m/employer/jobs/4/edit",
    start("/m/employer/jobs/4/edit"),
    "/m/employer/jobs/4/edit",
  ],
  [
    "/m/employer/jobs/4/applications",
    start("/m/employer/jobs/4/applications"),
    "/m/employer/jobs/4/applications",
  ],
  ["/m/company", start("/m/company"), "/m/company"],
  ["/m/employer/profile", "/m/employer/profile", "/m/employer/profile"],
  ["/m/seeker/chats", "/m/seeker/chats", "/m/seeker/chats"],
  ["/m/employer/chats/7", "/m/employer/chats/7", "/m/employer/chats/7"],
  ["/m/seeker/alerts", "/m/seeker/alerts", "/m/seeker/alerts"],
  ["/m/friends", start("/m/friends"), "/m/friends"],
  ["/m/game", start("/m/game"), "/m/game"],
  ["/m/game/rooms/9", start("/m/game/rooms/9"), "/m/game/rooms/9"],
  ["/m/game/rules", "/m/game/rules", "/m/game/rules"],
  ["/m/status", "/m/status", "/m/status"],
  ["/m/settings", "/m/settings", "/m/settings"],
  ["/m/settings/account", start("/m/settings/account"), "/m/settings/account"],
  ["/m/terms", "/m/terms", "/m/terms"],
  ["/m/privacy", "/m/privacy", "/m/privacy"],
];

function full(router: Awaited<ReturnType<typeof render>>) {
  const { pathname, search } = router.state.location;
  return search.startsWith("?next=") ? pathname + search : pathname;
}

function insideDynamic() {
  expect(container.querySelector(dynamicRoot)).not.toBeNull();
  expect(container.querySelector(".site-header")).toBeNull();
  expect(container.textContent).not.toContain("Page not found");
}

describe("every Dynamic route renders inside the shell", () => {
  test.each(routeTable)("%s (guest → %s)", async (path, guest) => {
    const router = await render(path);
    insideDynamic();
    expect(full(router)).toBe(guest);
  });

  test.each(routeTable)(
    "%s (signed in → %s)",
    async (path, _guest, signedIn) => {
      const router = await render(path, "authenticated");
      insideDynamic();
      expect(full(router)).toBe(signedIn);
    },
  );

  test("an unknown /m path is a 404 inside Dynamic mode", async () => {
    const router = await render("/m/nowhere/at/all");
    expect(where(router)).toBe("/m/nowhere/at/all");
    expect(container.querySelector(dynamicRoot)).not.toBeNull();
    expect(container.querySelector(".site-header")).toBeNull();
    expect(find("h1", "Page not found")).toBeTruthy();
    await click(find("a", "Back to WOZU"));
    expect(where(router)).toBe("/m/seeker/jobs");
  });

  test("the applicants of one job: Classic's page (#99) inside Dynamic mode", async () => {
    localStorage.setItem(ROLE_KEY, "employer");
    api.handler = (url) =>
      url.pathname === "/api/companies/me"
        ? { body: company }
        : url.pathname === "/api/jobs/mine"
          ? { body: [{ id: 4, title: "Cook", status: "open" }] }
          : url.pathname === "/api/jobs/4/applications"
            ? {
                body: {
                  items: [
                    {
                      id: 11,
                      job_id: 4,
                      applicant_id: 7,
                      company_id: 1,
                      intro_video_id: null,
                      status: "shortlisted",
                      cover_note: null,
                      conversation_id: 55,
                      applied_at: "2026-11-13T09:00:00Z",
                      updated_at: "2026-11-14T11:00:00Z",
                      viewed_at: "2026-11-14T10:00:00Z",
                      applicant_display_name: "Bob Jones",
                      applicant_position: "Cook",
                    },
                  ],
                  next_cursor: null,
                },
              }
            : undefined;
    const router = await render(
      "/m/employer/jobs/4/applications",
      "authenticated",
    );
    insideDynamic();
    expect(
      container.querySelector('[data-testid="employer-applications-page"]'),
    ).not.toBeNull();
    // The back bar names the screen; the page keeps the only h1.
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(find("h1", "Job Applications")).toBeTruthy();
    expect(find("header span", "Job Applications")).toBeTruthy();
    expect(container.textContent).toContain("Bob Jones");
    // Its Classic links stay in Dynamic mode (bridge.ts).
    await click(find("a", "Open Conversation ↗"));
    expect(where(router)).toBe("/m/employer/chats/55");
  });
});

describe("links from outside the app open Dynamic mode when it was chosen", () => {
  test.each([
    ["/verify-email?token=abc", "/m/verify-email", "?token=abc", ""],
    ["/reset-password?token=abc", "/m/reset-password", "?token=abc", ""],
    ["/oauth/callback#error=denied", "/m/oauth/callback", "", "#error=denied"],
  ])("%s → %s, token kept", async (link, twin, search, hash) => {
    localStorage.setItem(UI_KEY, "dynamic");
    const router = await render(link);
    expect(router.state.location).toMatchObject({
      pathname: twin,
      search,
      hash,
    });
    insideDynamic();
  });

  test.each(["/verify-email?token=abc", "/reset-password?token=abc"])(
    "%s stays Classic when Dynamic mode was not chosen",
    async (link) => {
      const router = await render(link);
      expect(where(router)).toBe(link.split("?")[0]);
      expect(container.querySelector(".site-header")).not.toBeNull();
      expect(container.querySelector(dynamicRoot)).toBeNull();
    },
  );

  test("the 42 sign-in callback with tokens lands on the Dynamic profile", async () => {
    localStorage.setItem(UI_KEY, "dynamic");
    // The test's session is fixed; in the app loginWithTokens makes it "authenticated".
    const router = await render(
      "/oauth/callback#access_token=a&refresh_token=r&token_type=bearer",
      "authenticated",
    );
    await settle();
    expect(where(router)).toBe("/m/profile");
    expect(router.state.location.hash).toBe("");
    insideDynamic();
  });
});

describe("sign-in screens in Dynamic mode", () => {
  test("the 42 button is shown and not hidden by Dynamic mode's CSS", async () => {
    await render("/m/login");
    expect(
      container.querySelector('a[href="/api/auth/oauth/42/start"]'),
    ).not.toBeNull();
    expect(mobileCss).not.toContain("/api/auth/oauth/");
  });

  test("“Forgot password” and “Back to sign in” stay in Dynamic mode", async () => {
    const router = await render("/m/login");
    const forgot = container.querySelector<HTMLAnchorElement>(
      'a[href="/forgot-password"]',
    )!;
    await click(forgot);
    expect(where(router)).toBe("/m/forgot-password");
    insideDynamic();
    await click(container.querySelector('a[href="/login"]')!);
    expect(where(router)).toBe("/m/login");
  });
});

describe("Settings opens the Dynamic twins and is the only way out", () => {
  test("friends, game, rules and status rows point into /m", async () => {
    await render("/m/settings", "authenticated");
    const hrefs = Array.from(container.querySelectorAll("a"), (a) =>
      a.getAttribute("href"),
    );
    for (const href of ["/m/friends", "/m/game", "/m/game/rules", "/m/status"])
      expect(hrefs).toContain(href);
    expect(hrefs.filter((href) => href && !href.startsWith("/m"))).toEqual([]);
  });

  // Sweep finding: the legal pages are reachable from Settings, signed in or not.
  test.each(["anonymous", "authenticated"] as const)(
    "a %s user finds the Terms of Service and Privacy Policy rows",
    async (session) => {
      const router = await render("/m/settings", session);
      expect(find("a", "Terms of Service").getAttribute("href")).toBe(
        "/m/terms",
      );
      expect(find("a", "Privacy Policy").getAttribute("href")).toBe(
        "/m/privacy",
      );
      await click(find("a", "Privacy Policy"));
      expect(where(router)).toBe("/m/privacy");
    },
  );

  test("a guest's game row opens the rules in /m", async () => {
    await render("/m/settings");
    expect(find("a", "Turing Duel gameGame rules").getAttribute("href")).toBe(
      "/m/game/rules",
    );
  });

  test("a reused screen navigating to '/' or a game room stays in /m", async () => {
    const router = await render("/m/game", "authenticated");
    await act(() => router.navigate("/game/rooms/5"));
    await settle();
    expect(where(router)).toBe("/m/game/rooms/5");
    await act(() => router.navigate("/"));
    await settle();
    expect(where(router)).toBe("/m");
    insideDynamic();
  });

  test("the employer profile tab opens the personal profile too", async () => {
    await render("/m/employer/profile", "authenticated");
    expect(find("a", "My profile").getAttribute("href")).toBe("/m/profile");
  });
});
