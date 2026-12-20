import { describe, expect, test, vi } from "vitest";
import { act } from "react";
import i18n from "../../i18n";
import { fetchSamples } from "./samples";
import {
  readRole,
  readUiVersion,
  ROLE_KEY,
  UI_KEY,
  writeUiVersion,
} from "./storage";
import {
  api,
  click,
  company,
  container,
  dynamicRoot,
  find,
  render,
  requests,
  settle,
  stubWidth,
  where,
} from "./test-helpers";

describe("mode switch", () => {
  test("nothing stored: '/' stays the Classic home (default Classic)", async () => {
    const router = await render("/");
    expect(readUiVersion()).toBeNull();
    expect(where(router)).toBe("/");
    expect(container.querySelector(".site-header")).not.toBeNull();
    expect(container.querySelector(dynamicRoot)).toBeNull();
  });

  test("'dynamic' stored: '/' redirects to /m", async () => {
    localStorage.setItem(UI_KEY, "dynamic");
    const router = await render("/");
    expect(where(router)).toBe("/m");
    expect(container.querySelector(dynamicRoot)).not.toBeNull();
  });

  test("step 1's stored 'mobile' is read once as 'dynamic' and rewritten", async () => {
    localStorage.setItem(UI_KEY, "mobile");
    expect(readUiVersion()).toBe("dynamic");
    expect(localStorage.getItem(UI_KEY)).toBe("dynamic");
    localStorage.setItem(UI_KEY, "mobile");
    const router = await render("/");
    expect(where(router)).toBe("/m");
    expect(localStorage.getItem(UI_KEY)).toBe("dynamic");
  });

  test("'classic' stored or a broken value: '/' stays classic", async () => {
    localStorage.setItem(UI_KEY, "classic");
    expect(where(await render("/"))).toBe("/");
    localStorage.setItem(UI_KEY, "tablet");
    expect(readUiVersion()).toBeNull();
  });

  test("the Classic header link “Dynamic mode” stores 'dynamic' and opens /m", async () => {
    const router = await render("/");
    await click(find("a", "Dynamic mode"));
    expect(localStorage.getItem(UI_KEY)).toBe("dynamic");
    expect(where(router)).toBe("/m");
  });

  test("on narrow screens the header link is an icon and keeps its name for screen readers", async () => {
    await render("/");
    const link = container.querySelector('[data-testid="dynamic-mode-link"]')!;
    const icon = link.querySelector("svg")!;
    const name = link.querySelector("span")!;
    // Below 640px: the label is visually hidden, the icon shows (and is hidden from AT).
    expect(name.textContent).toBe("Dynamic mode");
    expect(name.classList).toContain("max-sm:sr-only");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.classList).toContain("sm:hidden");
    // Still a 44px target.
    expect(link.classList).toContain("min-w-11");
    expect(link.classList).toContain("min-h-11");
  });

  test("Settings › Classic mode stores 'classic' and opens '/'", async () => {
    writeUiVersion("dynamic");
    const router = await render("/m/settings");
    await click(find("button", "Classic modePages, header and lists"));
    expect(localStorage.getItem(UI_KEY)).toBe("classic");
    expect(where(router)).toBe("/");
    expect(container.querySelector(".site-header")).not.toBeNull();
  });

  test("blocked storage never breaks the app", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readUiVersion()).toBeNull();
    expect(readRole()).toBe("seeker");
    expect(() => writeUiVersion("dynamic")).not.toThrow();
    expect(where(await render("/"))).toBe("/");
  });

  test("focus still moves to main when leaving the classic '/'", async () => {
    const router = await render("/");
    await act(() => router.navigate("/privacy"));
    await settle();
    expect(document.activeElement?.id).toBe("main");
  });
});

describe("sample manifest", () => {
  test("an empty list shows the ink backdrop, the wordmark and the buttons only", async () => {
    await render("/m");
    expect(container.querySelector(".bg-ink")).not.toBeNull();
    expect(container.querySelectorAll("video")).toHaveLength(0);
    expect(find('[data-testid="wordmark"]', "WOZU")).toBeTruthy();
    expect(find("a", "Create your video").getAttribute("href")).toBe(
      "/m/video",
    );
    expect(find("a", "Hire staff").getAttribute("href")).toBe(
      "/m/start/employer",
    );
    expect(
      container.querySelector('a[aria-label="Account"]')?.getAttribute("href"),
    ).toBe("/m/welcome");
  });

  test("a non-empty list shows one labelled, muted, looping video per sample", async () => {
    api.handler = (url) =>
      url.pathname === "/samples/manifest.json"
        ? {
            body: {
              videos: [
                {
                  src: "/samples/ardi.mp4",
                  name: "Ardi B",
                  position: "Waiter",
                },
                { src: "/samples/mina.mp4", name: "Mina K" },
                { src: "/samples/03-ad.webm" },
              ],
            },
          }
        : undefined;
    await render("/m");
    const videos = container.querySelectorAll("video");
    expect(videos).toHaveLength(3);
    expect(videos[0].getAttribute("src")).toBe("/samples/ardi.mp4");
    expect(videos[0].getAttribute("aria-label")).toBe("Video of Ardi B");
    expect(videos[0].muted).toBe(true);
    expect(videos[0].loop).toBe(true);
    expect(container.textContent).toContain("Waiter");
    // No sidecar caption: no caption block, and a numbered label instead of a name.
    expect(videos[2].getAttribute("aria-label")).toBe("Sample video 3");
    expect(container.querySelectorAll('[data-testid="caption"]')).toHaveLength(
      2,
    );
    // No real user's video is ever asked for on the guest home.
    expect(requests("GET", "/api/media/feed")).toHaveLength(0);
  });

  test("tapping a video toggles the sound", async () => {
    api.handler = (url) =>
      url.pathname === "/samples/manifest.json"
        ? { body: { videos: [{ src: "/samples/a.mp4", name: "A" }] } }
        : undefined;
    await render("/m");
    const tap = container.querySelector<HTMLButtonElement>(
      '[data-testid="sound-toggle"]',
    )!;
    expect(tap.getAttribute("aria-label")).toBe("Turn sound on");
    await click(tap);
    expect(container.querySelector("video")!.muted).toBe(false);
    expect(tap.getAttribute("aria-pressed")).toBe("true");
  });

  test("files outside /samples/ or a broken manifest give no samples", async () => {
    api.handler = () => ({
      body: { videos: [{ src: "https://evil.example/x.mp4", name: "X" }] },
    });
    expect(await fetchSamples()).toEqual([]);
    api.handler = () => ({ status: 404, body: {} });
    expect(await fetchSamples()).toEqual([]);
    api.handler = () => ({
      body: { videos: [{ src: "/samples/ok.mp4", name: "Ok" }] },
    });
    expect(await fetchSamples()).toEqual([
      { src: "/samples/ok.mp4", name: "Ok" },
    ]);
    api.handler = () => ({
      body: { videos: [{ src: "/samples/../secret.mp4" }] },
    });
    expect(await fetchSamples()).toEqual([]);
    api.handler = () => ({
      body: { videos: [{ src: "/samples/sub/x.mp4" }] },
    });
    expect(await fetchSamples()).toEqual([]);
  });
});

describe("onboarding", () => {
  test("welcome links to both start screens and the legal pages", async () => {
    await render("/m/welcome");
    expect(find("h1", "Welcome to WOZU")).toBeTruthy();
    expect(find("a", "Find a job").getAttribute("href")).toBe(
      "/m/start/seeker",
    );
    expect(find("a", "Hire an Employee").getAttribute("href")).toBe(
      "/m/start/employer",
    );
    expect(find("a", "Terms of Service").getAttribute("href")).toBe("/m/terms");
    expect(find("a", "Privacy Policy").getAttribute("href")).toBe("/m/privacy");
    expect(container.querySelector('button[aria-label="Back"]')).not.toBeNull();
  });

  test("start screens send sign-up and log-in back to the role's home", async () => {
    await render("/m/start/employer");
    expect(find("h1", "Hire fast")).toBeTruthy();
    expect(find("a", "Sign up").getAttribute("href")).toBe(
      "/m/register?next=%2Fm%2Femployer%2Fhr",
    );
    expect(find("a", "Log in").getAttribute("href")).toBe(
      "/m/login?next=%2Fm%2Femployer%2Fhr",
    );
  });

  test("“Continue without video” opens the seeker shell as a guest", async () => {
    localStorage.setItem(ROLE_KEY, "employer");
    const router = await render("/m/video");
    await click(find("a", "Continue without video"));
    expect(where(router)).toBe("/m/seeker/jobs");
    expect(readRole()).toBe("seeker");
    expect(container.querySelector('[data-testid="tabbar"]')).not.toBeNull();
    expect(find("h1", "Jobs")).toBeTruthy();
  });

  test("a guest pressing Take video or Upload video signs up first", async () => {
    await render("/m/video");
    const gate = "/m/start/seeker?next=%2Fm%2Fvideo";
    expect(find("a", "Take video").getAttribute("href")).toBe(gate);
    expect(find("a", "Upload video").getAttribute("href")).toBe(gate);
  });

  test("signed-in Take video opens the existing recorder inside the shell", async () => {
    await render("/m/video", "authenticated");
    expect(find("a", "Take video").getAttribute("href")).toBe("/m/videos");
    expect(find("a", "Upload video").getAttribute("href")).toBe(
      "/m/video/upload",
    );
  });

  test("the Dynamic mode login form has no 42 button", async () => {
    await render("/m/login?next=%2Fm%2Fseeker%2Fjobs");
    expect(container.querySelector('input[type="email"]')).not.toBeNull();
    expect(container.querySelector(".m-auth")).not.toBeNull();
  });
});

describe("guest preview", () => {
  test.each([
    "/m/seeker/chats",
    "/m/seeker/alerts",
    "/m/seeker/profile",
    "/m/employer/chats",
    "/m/employer/jobs",
    "/m/employer/alerts",
    "/m/employer/profile",
  ])("%s shows a sign-up prompt instead of data", async (path) => {
    await render(path);
    const gate = container.querySelector('[data-testid="guest-gate"]');
    expect(gate).not.toBeNull();
    const next = encodeURIComponent(path);
    expect(find("a", "Sign up").getAttribute("href")).toBe(
      `/m/register?next=${next}`,
    );
    expect(find("a", "Log in").getAttribute("href")).toBe(
      `/m/login?next=${next}`,
    );
    for (const api of [
      "/api/conversations",
      "/api/jobs/mine",
      "/api/users/me",
      "/api/companies/me",
    ])
      expect(requests("GET", api)).toHaveLength(0);
  });

  test("seeker Jobs is public: guests see open jobs", async () => {
    api.handler = (url) =>
      url.pathname === "/api/jobs/open"
        ? {
            body: {
              items: [
                {
                  id: 3,
                  title: "Barista",
                  company_name: "Acme Cafe",
                  location: "Al Barsha",
                  salary_amount: "3000",
                  salary_currency: "AED",
                  salary_type: "monthly",
                },
              ],
              next_cursor: null,
            },
          }
        : undefined;
    await render("/m/seeker/jobs");
    const card = container.querySelector<HTMLAnchorElement>(
      '[data-testid="job-card"]',
    )!;
    expect(card.getAttribute("href")).toBe("/m/jobs/3");
    expect(card.textContent).toContain("Barista");
    expect(card.textContent).toContain("Al Barsha");
    expect(card.textContent).toContain("AED");
    expect(container.querySelector('[data-testid="guest-gate"]')).toBeNull();
  });

  test("guest profile still offers Settings and the legal pages", async () => {
    await render("/m/seeker/profile");
    expect(container.querySelector('a[href="/m/settings"]')).not.toBeNull();
    expect(container.querySelector('a[href="/m/terms"]')).not.toBeNull();
    expect(container.querySelector('a[href="/m/privacy"]')).not.toBeNull();
  });

  test("session screens send guests to the start screen with next", async () => {
    const router = await render("/m/profile");
    expect(where(router)).toBe("/m/start/seeker");
    expect(new URLSearchParams(router.state.location.search).get("next")).toBe(
      "/m/profile",
    );
  });
});

describe("tabs", () => {
  test("seeker has 4 tabs and the active one has aria-current", async () => {
    await render("/m/seeker/alerts", "authenticated");
    const tabs = container.querySelectorAll('[data-testid="tabbar"] a');
    expect(Array.from(tabs).map((tab) => tab.textContent)).toEqual([
      "Jobs",
      "Chats",
      "Alerts",
      "Profile",
    ]);
    expect(
      find("[data-testid=tabbar] a", "Alerts").getAttribute("aria-current"),
    ).toBe("page");
    expect(find("h3", "No alerts yet")).toBeTruthy();
  });

  test("employer has 5 tabs", async () => {
    await render("/m/employer/alerts");
    const tabs = container.querySelectorAll('[data-testid="tabbar"] a');
    expect(Array.from(tabs).map((tab) => tab.getAttribute("href"))).toEqual([
      "/m/employer/hr",
      "/m/employer/chats",
      "/m/employer/jobs",
      "/m/employer/alerts",
      "/m/employer/profile",
    ]);
  });

  test("the tab bar and the Dynamic root mirror in Arabic, not in English", async () => {
    await render("/m/seeker/jobs");
    const bar = () => container.querySelector('[data-testid="tabbar"]')!;
    const rootDir = () =>
      container.querySelector(dynamicRoot)!.getAttribute("dir");
    expect(bar().getAttribute("dir")).toBe("ltr");
    expect(rootDir()).toBe("ltr");
    await act(() => i18n.changeLanguage("ar"));
    await settle();
    expect(bar().getAttribute("dir")).toBe("rtl");
    expect(rootDir()).toBe("rtl");
  });

  test("narrow (< 768px): a bottom tab bar and no rail", async () => {
    stubWidth(false);
    await render("/m/seeker/jobs");
    const bar = container.querySelector('[data-testid="tabbar"]')!;
    expect(bar).not.toBeNull();
    expect(bar.className).toContain("bottom-0");
    expect(container.querySelector('[data-testid="tabrail"]')).toBeNull();
  });

  test("wide (768px and up): a rail on the inline-start side, no bottom bar", async () => {
    stubWidth(true);
    await render("/m/employer/alerts");
    const rail = container.querySelector('[data-testid="tabrail"]')!;
    expect(rail).not.toBeNull();
    expect(container.querySelector('[data-testid="tabbar"]')).toBeNull();
    expect(rail.querySelectorAll("a")).toHaveLength(5);
    // The rail's edge is a logical border, so Arabic moves it to the right on its own.
    expect(rail.closest("aside")!.className).toContain("border-e");
    expect(rail.getAttribute("dir")).toBe("ltr");
    await act(() => i18n.changeLanguage("ar"));
    await settle();
    expect(rail.getAttribute("dir")).toBe("rtl");
  });

  test.each([false, true])(
    "the chats page has one h1, the tab header (wide: %s)",
    async (wide) => {
      stubWidth(wide);
      api.handler = (url) =>
        url.pathname === "/api/conversations" ? { body: [] } : undefined;
      await render("/m/seeker/chats", "authenticated");
      const headings = container.querySelectorAll("h1");
      expect(headings).toHaveLength(1);
      expect(headings[0].textContent).toBe("Chats");
      expect(find("h2", "Messages")).toBeTruthy();
    },
  );

  test("wide chats show the list and a hint pane side by side", async () => {
    stubWidth(true);
    api.handler = (url) =>
      url.pathname === "/api/conversations" ? { body: [] } : undefined;
    await render("/m/seeker/chats", "authenticated");
    expect(
      container.querySelector('[data-testid="chat-panes"]'),
    ).not.toBeNull();
    expect(find("h3", "Choose a chat")).toBeTruthy();
  });

  test("My jobs splits Open and Closed and has a create button", async () => {
    api.handler = (url) =>
      url.pathname === "/api/companies/me"
        ? { body: company }
        : url.pathname === "/api/jobs/mine"
          ? {
              body: [
                { id: 1, title: "Cook", status: "open", applications_count: 2 },
                {
                  id: 2,
                  title: "Driver",
                  status: "draft",
                  applications_count: 0,
                },
              ],
            }
          : undefined;
    await render("/m/employer/jobs", "authenticated");
    const titles = () =>
      Array.from(container.querySelectorAll('[data-testid="job-title"]')).map(
        (e) => e.textContent,
      );
    expect(titles()).toEqual(["Cook"]);
    const applicants = find("a", "Applications");
    expect(applicants.getAttribute("href")).toBe(
      "/m/employer/jobs/1/applications",
    );
    expect(applicants.getAttribute("aria-label")).toBe("Applications for Cook");
    await click(find('[role="tab"]', "Closed"));
    expect(titles()).toEqual(["Driver"]);
    expect(find("a", "New job").getAttribute("href")).toBe(
      "/m/employer/jobs/new",
    );
  });
  test("My jobs without a company asks for one and never calls GET /api/jobs/mine", async () => {
    // GET /api/companies/me answers 200 null for a user without a company.
    api.handler = (url) =>
      url.pathname === "/api/companies/me" ? { body: null } : undefined;
    await render("/m/employer/jobs", "authenticated");
    expect(find("h3", "Create your company to post jobs.")).toBeTruthy();
    expect(find("a", "Create company").getAttribute("href")).toBe(
      "/m/company/new",
    );
    expect(requests("GET", "/api/companies/me")).toHaveLength(1);
    expect(requests("GET", "/api/jobs/mine")).toHaveLength(0);
  });

  test.each([
    "/m/employer/jobs/new",
    "/m/employer/jobs/4/edit",
    "/m/employer/jobs/4/applications",
  ])(
    "%s without a company shows the company prompt and no employer request",
    async (path) => {
      api.handler = (url) =>
        url.pathname === "/api/companies/me" ? { body: null } : undefined;
      await render(path, "authenticated");
      expect(
        container.querySelector('[data-testid="company-required"]'),
      ).not.toBeNull();
      expect(find("a", "Create company").getAttribute("href")).toBe("/company");
      expect(requests("GET", "/api/jobs/mine")).toHaveLength(0);
      expect(requests("GET", "/api/jobs/4/applications")).toHaveLength(0);
    },
  );
});

describe("role switch sheet", () => {
  async function openSheet() {
    await click(container.querySelector('[data-testid="role-button"]')!);
    expect(
      container.querySelector('[data-testid="role-sheet"]'),
    ).not.toBeNull();
  }

  test("to company with a company: the HR tab", async () => {
    api.handler = (url) =>
      url.pathname === "/api/companies/me"
        ? { body: company }
        : url.pathname === "/api/media/feed"
          ? { body: { items: [], next_cursor: null } }
          : undefined;
    const router = await render("/m/seeker/jobs", "authenticated");
    await openSheet();
    await click(find("button", "Switch to Company"));
    expect(where(router)).toBe("/m/employer/hr");
    expect(readRole()).toBe("employer");
  });

  test("to company without a company: company creation", async () => {
    api.handler = (url) =>
      url.pathname === "/api/companies/me" ? { body: null } : undefined;
    const router = await render("/m/seeker/jobs", "authenticated");
    await openSheet();
    await click(find("button", "Switch to Company"));
    expect(where(router)).toBe("/m/company/new");
    expect(readRole()).toBe("employer");
  });

  test("to job seeker, and Cancel closes without switching", async () => {
    const router = await render("/m/employer/alerts", "authenticated");
    await openSheet();
    await click(find("button", "Cancel"));
    expect(container.querySelector('[data-testid="role-sheet"]')).toBeNull();
    expect(where(router)).toBe("/m/employer/alerts");
    await openSheet();
    await click(find("button", "Switch to job seeker"));
    expect(where(router)).toBe("/m/seeker/jobs");
    expect(readRole()).toBe("seeker");
  });

  test("a guest switches to the employer guest shell", async () => {
    const router = await render("/m/seeker/jobs");
    await openSheet();
    await click(find("button", "Switch to Company"));
    expect(where(router)).toBe("/m/employer/hr");
  });
});

describe("HR feed", () => {
  const feed = {
    items: [
      {
        id: 11,
        user_id: 42,
        signed_url: "/files/videos/a.mp4?sig=x",
        author_name: "Sara M",
        author_position: "Cook",
      },
    ],
    next_cursor: null,
  };

  test("resume opens the profile and message creates a conversation", async () => {
    api.handler = (url, init) => {
      if (url.pathname === "/api/companies/me") return { body: company };
      if (url.pathname === "/api/media/feed") return { body: feed };
      if (url.pathname === "/api/conversations" && init.method === "POST")
        return { status: 201, body: { id: 9 } };
      if (url.pathname === "/api/conversations/9")
        return {
          body: {
            id: 9,
            type: "direct",
            unread_count: 0,
            peer: { id: 42, display_name: "Sara M", avatar_url: null },
          },
        };
      return undefined;
    };
    const router = await render("/m/employer/hr", "authenticated");
    expect(container.querySelector("video")?.getAttribute("src")).toBe(
      feed.items[0].signed_url,
    );
    expect(container.textContent).toContain("Sara M");
    expect(container.textContent).toContain("Cook");
    expect(
      container.querySelector('a[aria-label="Resume"]')?.getAttribute("href"),
    ).toBe("/m/users/42");
    await click(container.querySelector('button[aria-label="Message"]')!);
    const [call] = requests("POST", "/api/conversations");
    expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({
      type: "direct",
      peer_user_id: 42,
    });
    expect(where(router)).toBe("/m/employer/chats/9");
    // The thread is titled with the candidate's name, not "Direct Conversation".
    expect(find("h2", "Sara M")).toBeTruthy();
    expect(container.textContent).not.toContain("Direct Conversation");
  });

  test("an employer without a company is sent to company creation", async () => {
    api.handler = (url) =>
      url.pathname === "/api/companies/me" ? { body: null } : undefined;
    const router = await render("/m/employer/hr", "authenticated");
    expect(where(router)).toBe("/m/company/new");
  });

  test.each([
    ["en", "register"],
    ["en", "login"],
    ["ar", "register"],
    ["ar", "login"],
  ])(
    "empty guest candidates in %s offers %s with employer return path",
    async (language, action) => {
      await i18n.changeLanguage(language);
      localStorage.setItem(ROLE_KEY, "seeker");
      const router = await render("/m/employer/hr");
      expect(container.textContent).toContain(i18n.t("mobile:noCandidates"));
      expect(container.querySelector("video")).toBeNull();
      expect(requests("GET", "/api/media/feed")).toHaveLength(0);
      const link = container.querySelector<HTMLAnchorElement>(
        `a[href="/m/${action}?next=%2Fm%2Femployer%2Fhr"]`,
      );
      expect(link).not.toBeNull();
      await click(link!);
      expect(where(router)).toBe(`/m/${action}`);
      expect(
        new URLSearchParams(router.state.location.search).get("next"),
      ).toBe("/m/employer/hr");
      expect(readRole()).toBe("employer");
    },
  );

  test("unavailable guest samples still offer sign-in instead of a blank page", async () => {
    api.handler = (url) =>
      url.pathname === "/samples/manifest.json" ? { status: 503 } : undefined;
    await render("/m/employer/hr");
    expect(container.textContent).toContain("No candidate videos yet");
    expect(
      container.querySelector('[data-testid="guest-gate"]'),
    ).not.toBeNull();
    expect(requests("GET", "/api/media/feed")).toHaveLength(0);
  });

  test("guests see samples, never the real feed, and buttons lead to sign-up", async () => {
    api.handler = (url) =>
      url.pathname === "/samples/manifest.json"
        ? { body: { videos: [{ src: "/samples/a.mp4", name: "Ardi B" }] } }
        : undefined;
    const router = await render("/m/employer/hr");
    expect(requests("GET", "/api/media/feed")).toHaveLength(0);
    expect(container.querySelector("video")?.getAttribute("src")).toBe(
      "/samples/a.mp4",
    );
    await click(container.querySelector('button[aria-label="Message"]')!);
    expect(where(router)).toBe("/m/start/employer");
  });
});

describe("job detail inside Dynamic mode (JobDetailPage, #47)", () => {
  const job = {
    id: 3,
    owner_id: 9,
    title: "Barista",
    description: "Morning shifts.",
    company_name: "Acme Cafe",
    location: "Al Barsha",
    latitude: 25.1,
    longitude: 55.2,
    salary_amount: "3000",
    salary_currency: "AED",
    salary_type: "monthly",
    schedule: "full_time",
    urgency: "normal",
    status: "open",
    views_count: 1,
    applications_count: 0,
    created_at: "2026-11-01T00:00:00Z",
  };
  const applyWithVideo = "Apply with Video ↗";

  async function submitApplication() {
    await click(find("button", applyWithVideo));
    const form = document.querySelector<HTMLFormElement>(
      "form:has(#apply-cover-note)",
    )!;
    await act(async () => form.requestSubmit());
    await settle();
  }

  test("/m/jobs/:id is Classic's JobDetailPage inside the Dynamic frame", async () => {
    api.handler = (url) =>
      url.pathname === "/api/jobs/3" ? { body: job } : undefined;
    await render("/m/jobs/3", "authenticated");
    const frame = container.querySelector(dynamicRoot)!;
    expect(frame.querySelector("h1")?.textContent).toBe("Barista");
    expect(frame.textContent).toContain("Morning shifts.");
    // JobDetailPage's own Apply button and the view it records (#47).
    expect(find("button", applyWithVideo)).toBeTruthy();
    expect(requests("POST", "/api/jobs/3/view")).toHaveLength(1);
    // The Dynamic back bar, not the Classic header.
    expect(container.querySelector(".site-header")).toBeNull();
    expect(container.querySelector('button[aria-label="Back"]')).toBeTruthy();
  });

  test("its “Back to all jobs” link opens the Dynamic Jobs tab", async () => {
    api.handler = (url) =>
      url.pathname === "/api/jobs/3" ? { body: job } : undefined;
    const router = await render("/m/jobs/3");
    await click(find("a", "← Back to all jobs"));
    expect(where(router)).toBe("/m/seeker/jobs");
  });

  test.each([
    [
      { code: "no_video", next_step: "video" },
      "Go to Video Resumes →",
      "/m/videos",
    ],
    [
      { code: "profile_incomplete", next_step: "profile" },
      "Complete Profile Now →",
      "/m/profile",
    ],
  ])("apply guard %o: %s opens %s", async (detail, button, target) => {
    api.handler = (url, init) => {
      if (url.pathname === "/api/jobs/3") return { body: job };
      if (url.pathname === "/api/jobs/3/apply" && init.method === "POST")
        return { status: 422, body: { detail } };
      return undefined;
    };
    const router = await render("/m/jobs/3", "authenticated");
    await submitApplication();
    expect(requests("POST", "/api/jobs/3/apply")).toHaveLength(1);
    await click(find("button", button));
    expect(where(router)).toBe(target);
  });

  test("a successful apply says so and stays on the job", async () => {
    api.handler = (url, init) => {
      if (url.pathname === "/api/jobs/3") return { body: job };
      if (url.pathname === "/api/jobs/3/apply" && init.method === "POST")
        return { status: 201, body: { id: 1, status: "submitted" } };
      return undefined;
    };
    const router = await render("/m/jobs/3", "authenticated");
    await submitApplication();
    expect(where(router)).toBe("/m/jobs/3");
    expect(container.textContent).toContain("Application submitted!");
  });

  test("a guest pressing Apply signs in inside Dynamic mode and comes back", async () => {
    api.handler = (url) =>
      url.pathname === "/api/jobs/3" ? { body: job } : undefined;
    const router = await render("/m/jobs/3");
    await click(find("button", applyWithVideo));
    expect(where(router)).toBe("/m/login");
    expect(new URLSearchParams(router.state.location.search).get("next")).toBe(
      "/m/jobs/3",
    );
    expect(requests("POST", "/api/jobs/3/apply")).toHaveLength(0);
  });
});

describe("Classic links inside Dynamic mode", () => {
  // The full Classic → /m table is in coverage.test.tsx.
  test("a reused screen navigating to /profile stays in Dynamic mode", async () => {
    const router = await render("/m/settings", "authenticated");
    await act(() => router.navigate("/profile?tab=1"));
    await settle();
    expect(router.state.location.pathname).toBe("/m/profile");
    expect(router.state.location.search).toBe("?tab=1");
  });

  test("outside Dynamic mode Classic paths are untouched", async () => {
    const router = await render("/privacy");
    await act(() => router.navigate("/terms"));
    await settle();
    expect(where(router)).toBe("/terms");
  });
});

// Classic page roots centre themselves with `mx-auto`. In the flex column of Screen an
// auto margin sizes the root to its content, so at 360px /m/seeker/applications (809px)
// and /m/game/rules (666px) scrolled sideways. Every reused root takes the full width.
describe("reused Classic pages take the full column width", () => {
  const fills = (column: Element) =>
    column.className.split(/\s+/).includes("[&>*]:w-full");

  test.each([
    ["/m/seeker/applications", "authenticated"],
    ["/m/game/rules", "anonymous"],
    ["/m/status", "anonymous"],
    ["/m/terms", "anonymous"],
    ["/m/privacy", "anonymous"],
    ["/m/jobs/5", "anonymous"],
    ["/m/login", "anonymous"],
    ["/m/forgot-password", "anonymous"],
    ["/m/reset-password?token=x", "anonymous"],
    ["/m/verify-email?token=x", "anonymous"],
    ["/m/friends", "authenticated"],
    ["/m/game", "authenticated"],
    ["/m/profile", "authenticated"],
    ["/m/videos", "authenticated"],
    ["/m/company", "authenticated"],
    ["/m/employer/jobs/new", "authenticated"],
    ["/m/users/4", "authenticated"],
    ["/m/settings/account", "authenticated"],
  ] as const)("%s", async (path, session) => {
    await render(path, session);
    const column = container.querySelector('[data-testid="screen-content"]');
    expect(column).not.toBeNull();
    expect(fills(column!)).toBe(true);
    expect(column!.className).toContain("[&>*]:min-w-0");
  });

  test("Dynamic's own screens keep their children's sizes (the settings list)", async () => {
    await render("/m/settings");
    const column = container.querySelector('[data-testid="screen-content"]')!;
    expect(fills(column)).toBe(false);
  });
});
