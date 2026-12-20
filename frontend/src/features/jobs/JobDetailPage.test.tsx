import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, queryKeys } from "../../api/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { companyApi, type Company } from "../companies/api";
import * as client from "../../api/client";
import { SessionContext } from "../../app/session";
import * as api from "./api";
import { JobDetailPage } from "./JobDetailPage";
import type { Job } from "./types";

const mockJob: Job = {
  id: 42,
  owner_id: 3,
  company_name: "Quantum Cloud",
  title: "Full Stack Engineer",
  description:
    "Exciting opportunity to build real-time distributed web systems.",
  status: "active",
  latitude: 24.4539,
  longitude: 54.3773,
  location: "Abu Dhabi",
  salary_amount: 30000,
  salary_type: "monthly",
  salary_currency: "AED",
  schedule: "full_time",
  urgency: "hot",
  views_count: 120,
  applications_count: 8,
  created_at: "2026-11-10T12:00:00Z",
};

let root: Root;
let queries: QueryClient;
function render(children: ReactNode) {
  root.render(
    <QueryClientProvider client={queries}>{children}</QueryClientProvider>,
  );
}
const ownCompany: Company = {
  id: 3,
  owner_user_id: 7,
  name: "Employer",
  status: "active",
  created_at: "2026-12-03",
  updated_at: "2026-12-03",
};
let container: HTMLDivElement;
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const valueSetter = Object.getOwnPropertyDescriptor(element, "value")?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = Object.getOwnPropertyDescriptor(
    prototype,
    "value",
  )?.set;

  if (prototypeValueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }
}

describe("JobDetailPage (FE-24)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    queries = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.spyOn(companyApi, "get").mockResolvedValue(null);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    queries.clear();
  });

  it.each([
    ["owner with distinct user/company IDs", "7", ownCompany, true],
    ["user ID matching the job company", "3", null, false],
    ["different company", "3", { ...ownCompany, id: 4 }, false],
    ["anonymous", null, null, false],
  ])(
    "resolves the %s action from the session without a route prop",
    async (_, subject, company, owner) => {
      vi.mocked(companyApi.get).mockResolvedValue(company);
      vi.spyOn(client, "getAccessToken").mockReturnValue(
        subject
          ? `header.${btoa(JSON.stringify({ sub: subject }))}.signature`
          : null,
      );
      vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
      vi.spyOn(api, "recordJobView").mockResolvedValue();
      const router = createMemoryRouter(
        [{ path: "/jobs/:id", element: <JobDetailPage /> }],
        { initialEntries: ["/jobs/42"] },
      );
      await act(async () => {
        render(
          <SessionContext value={subject ? "authenticated" : "anonymous"}>
            <RouterProvider router={router} />
          </SessionContext>,
        );
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      if (!subject) expect(companyApi.get).not.toHaveBeenCalled();
      expect(
        Boolean(
          container.querySelector('a[href="/employer/jobs/42/applications"]'),
        ),
      ).toBe(owner);
      expect(container.textContent?.includes("Apply with Video")).toBe(!owner);
    },
  );

  it("renders job title, details, and records view on open", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    const viewSpy = vi.spyOn(api, "recordJobView").mockResolvedValue();

    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(<RouterProvider router={router} />);
    });

    expect(container.textContent).toContain("Full Stack Engineer");
    expect(container.textContent).toContain("Quantum Cloud");
    expect(container.textContent).toContain("AED 30,000 / Monthly");
    expect(container.textContent).toContain("120 views");
    expect(container.textContent).toContain("8 candidates applied");
    expect(container.textContent).toContain(
      "Exciting opportunity to build real-time",
    );

    expect(viewSpy).toHaveBeenCalledWith("42");
  });

  it("redirects unauthenticated user to /login?next=... when clicking apply", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();

    const router = createMemoryRouter(
      [
        { path: "/jobs/:id", element: <JobDetailPage /> },
        { path: "/login", element: <div>Login Page</div> },
      ],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(
        <SessionContext value="anonymous">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });

    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    expect(applyButton).toBeDefined();

    await act(async () => {
      applyButton?.click();
    });

    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toBe("?next=%2Fjobs%2F42");
  });

  it("opens apply modal and submits cover note successfully", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();
    const applySpy = vi
      .spyOn(api, "applyToJob")
      .mockResolvedValue({ id: 1, status: "pending" });

    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(
        <SessionContext value="authenticated">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });

    // Click Apply button
    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    expect(applyButton).toBeDefined();

    await act(async () => {
      applyButton?.click();
    });

    // Modal dialog should be in document
    const textarea = document.querySelector(
      "#apply-cover-note",
    ) as HTMLTextAreaElement;
    expect(textarea).not.toBeNull();

    await act(async () => {
      setNativeValue(textarea, "I love this role!");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const submitBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Submit Application"),
    );
    expect(submitBtn).toBeDefined();

    await act(async () => {
      submitBtn?.click();
    });

    expect(applySpy).toHaveBeenCalledWith("42", "I love this role!");
    expect(container.textContent).toContain("Application submitted!");
  });

  it("handles profile_incomplete apply guard and offers navigation to /profile", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();

    // Real backend error envelope: status 422, code "422", detail { code: "profile_incomplete", next_step: "profile" }
    const guardError = new ApiError(422, "422", {
      code: "profile_incomplete",
      next_step: "profile",
    });
    vi.spyOn(api, "applyToJob").mockRejectedValue(guardError);

    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(
        <SessionContext value="authenticated">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });

    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    await act(async () => {
      applyButton?.click();
    });

    const submitBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Submit Application"),
    );
    await act(async () => {
      submitBtn?.click();
    });

    expect(document.body.textContent).toContain(
      "Your candidate profile is incomplete",
    );
    expect(document.body.textContent).toContain("Complete Profile Now →");
  });

  it("handles no_video apply guard and offers navigation to /videos", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();

    // Real backend error envelope: status 422, code "422", detail { code: "no_video", next_step: "video" }
    const guardError = new ApiError(422, "422", {
      code: "no_video",
      next_step: "video",
    });
    vi.spyOn(api, "applyToJob").mockRejectedValue(guardError);

    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(
        <SessionContext value="authenticated">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });

    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    await act(async () => {
      applyButton?.click();
    });

    const submitBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Submit Application"),
    );
    await act(async () => {
      submitBtn?.click();
    });

    expect(document.body.textContent).toContain(
      "WOZU requires a video introduction",
    );
    expect(document.body.textContent).toContain("Go to Video Resumes →");
  });

  it("does not use a cached company after the session becomes anonymous", async () => {
    queries.setQueryData(queryKeys.companies.me, ownCompany);
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();
    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );
    await act(async () => {
      render(
        <SessionContext value="anonymous">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });
    expect(companyApi.get).not.toHaveBeenCalled();
    expect(
      container.querySelector('a[href="/employer/jobs/42/applications"]'),
    ).toBeNull();
    expect(container.textContent).toContain("Apply with Video");
  });

  it("keeps focus in cover note textarea while typing multiple characters", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();

    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );

    await act(async () => {
      render(
        <SessionContext value="authenticated">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });

    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    await act(async () => {
      applyButton?.click();
    });
    // Allow modal open and initial autofocus RAF to run
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    const textarea = document.querySelector("textarea");
    expect(textarea).not.toBeNull();
    textarea?.focus();
    expect(document.activeElement).toBe(textarea);

    // Type character by character with re-render / frame in between
    for (const char of ["H", "e", "l", "l", "o"]) {
      await act(async () => {
        const nextValue = (textarea!.value || "") + char;
        setNativeValue(textarea!, nextValue);
        textarea!.dispatchEvent(new Event("input", { bubbles: true }));
        textarea!.dispatchEvent(new Event("change", { bubbles: true }));
      });
      // Simulate frame / timer tick
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      expect(document.activeElement).toBe(textarea);
    }

    expect(textarea?.value).toBe("Hello");
  });

  // Sweep finding: the WAF's 403 is not the API's "your own job" 403.
  it("shows the security filter message when the WAF blocks the cover note", async () => {
    vi.spyOn(api, "fetchJobDetail").mockResolvedValue(mockJob);
    vi.spyOn(api, "recordJobView").mockResolvedValue();
    vi.spyOn(api, "applyToJob").mockRejectedValue(
      new ApiError(403, "waf_blocked", "blocked"),
    );
    const router = createMemoryRouter(
      [{ path: "/jobs/:id", element: <JobDetailPage /> }],
      { initialEntries: ["/jobs/42"] },
    );
    await act(async () => {
      render(
        <SessionContext value="authenticated">
          <RouterProvider router={router} />
        </SessionContext>,
      );
    });
    const applyButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Apply with Video"),
    );
    await act(async () => {
      applyButton?.click();
    });
    const submitBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Submit Application"),
    );
    await act(async () => {
      submitBtn?.click();
    });
    expect(document.body.textContent).toContain(
      "This text was blocked by the security filter. Please rephrase it and try again.",
    );
    expect(document.body.textContent).not.toContain("your own");
  });
});
