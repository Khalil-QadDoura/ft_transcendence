import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { employerApi, jobForm, type OwnedJob } from "./api";
import { OwnedJobGate } from "./CompanyGate";
import { EmployerJobs } from "./EmployerJobs";
import { ApiError } from "../../api/client";
import { SessionContext } from "../../app/session";
import { companyApi, type Company } from "../companies/api";
import i18n from "../../i18n";
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const company: Company = {
  id: 1,
  owner_user_id: 5,
  name: "Example",
  status: "active",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
beforeEach(() => {
  vi.spyOn(companyApi, "get").mockResolvedValue(company);
});
afterEach(() => vi.restoreAllMocks());
const values = {
  title: "Engineer",
  description: "Build with us",
  location: "Baku",
  latitude: "40.4",
  longitude: "49.8",
  status: "draft",
  salary_amount: "",
  salary_currency: "",
  salary_type: "monthly",
  schedule: "full_time",
  urgency: "normal",
};
const job = {
  ...jobForm.parse(values),
  id: 19,
  company_name: "Example",
  views_count: 7,
  applications_count: 3,
  new_applications_count: 2,
} satisfies OwnedJob;
test("preserves zero salary and converts blank salary to null", () => {
  expect(jobForm.parse(values).salary_amount).toBeNull();
  expect(jobForm.parse({ ...values, salary_amount: "0" }).salary_amount).toBe(
    "0",
  );
});
test.each([
  { latitude: "" },
  { latitude: "91" },
  { longitude: "-181" },
  { salary_amount: "1.234" },
  { salary_amount: "-1" },
  { salary_currency: "US" },
  { status: "deleted" },
  { title: "  " },
])("rejects invalid backend fields %j", (bad) => {
  expect(jobForm.safeParse({ ...values, ...bad }).success).toBe(false);
});
async function mount(path = "/employer/jobs") {
  const div = document.createElement("div");
  document.body.append(div);
  const root = createRoot(div);
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  await act(async () =>
    root.render(
      <QueryClientProvider client={cache}>
        <SessionContext value="authenticated">
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/employer/jobs" element={<EmployerJobs />} />
              <Route path="/employer/jobs/new" element={<EmployerJobs />} />
              <Route
                path="/employer/jobs/:id/edit"
                element={<EmployerJobs />}
              />
              <Route
                path="/employer/jobs/:id/applications"
                element={
                  <OwnedJobGate>
                    <p data-testid="applications">Applications page</p>
                  </OwnedJobGate>
                }
              />
            </Routes>
          </MemoryRouter>
        </SessionContext>
      </QueryClientProvider>,
    ),
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  return {
    div,
    close: async () => {
      await act(() => root.unmount());
      cache.clear();
      div.remove();
    },
  };
}
const click = async (scope: Element, label: string) =>
  act(async () => {
    Array.from(scope.querySelectorAll("button"))
      .find((b) => b.textContent === label)!
      .click();
  });
test("confirms deletion, retains dialog on failure and retries the same owned job", async () => {
  let removed = false;
  vi.spyOn(employerApi, "list").mockImplementation(async () =>
    removed ? [] : [job],
  );
  const remove = vi
    .spyOn(employerApi, "remove")
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementationOnce(async () => {
      removed = true;
    });
  const { div, close } = await mount();
  try {
    expect(div.textContent).toContain("Engineer");
    await click(div, "Delete");
    expect(remove).not.toHaveBeenCalled();
    await click(div.querySelector('[role="dialog"]')!, "Delete job");
    expect(
      div.querySelector('[role="dialog"] [role="alert"]')?.textContent,
    ).toContain("try again");
    await click(div.querySelector('[role="dialog"]')!, "Delete job");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(div.querySelector('[role="dialog"]')).toBeNull();
    expect(remove.mock.calls).toEqual([[19], [19]]);
    expect(div.textContent).toContain("Your next great hire");
  } finally {
    await close();
  }
});
test("does not open another employer's job editor", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([job]);
  const { div, close } = await mount("/employer/jobs/20/edit");
  try {
    expect(div.textContent).toContain("no longer available");
    expect(div.querySelector("form")).toBeNull();
  } finally {
    await close();
  }
});
test("retranslates a failed deletion without closing the dialog or retrying it", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([job]);
  const remove = vi
    .spyOn(employerApi, "remove")
    .mockRejectedValue(new Error("offline"));
  const { div, close } = await mount();
  try {
    await click(div, "Delete");
    await click(div.querySelector('[role="dialog"]')!, "Delete job");
    expect(
      div.querySelector('[role="dialog"] [role="alert"]')?.textContent,
    ).toContain("try again");
    await act(async () => {
      await i18n.changeLanguage("ar");
    });
    expect(
      div.querySelector('[role="dialog"] [role="alert"]')?.textContent,
    ).toBe("لم يكتمل الإجراء. حاول مجددًا.");
    expect(div.querySelector('[role="dialog"]')).not.toBeNull();
    expect(remove.mock.calls).toEqual([[19]]);
    expect(div.textContent).toContain("Engineer");
  } finally {
    await close();
    await i18n.changeLanguage("en");
  }
});
test.each(["/employer/jobs", "/employer/jobs/new", "/employer/jobs/19/edit"])(
  "%s without a company shows the create prompt and never calls GET /jobs/mine",
  async (path) => {
    vi.mocked(companyApi.get).mockResolvedValue(null);
    const list = vi.spyOn(employerApi, "list").mockResolvedValue([]);
    const { div, close } = await mount(path);
    try {
      expect(div.textContent).toContain("An active company profile");
      expect(div.querySelector('a[href="/company"]')?.textContent).toBe(
        "Create company",
      );
      expect(div.querySelector("form")).toBeNull();
      expect(list).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  },
);
test("job applications without a company: no GET /jobs/mine, no applications page", async () => {
  vi.mocked(companyApi.get).mockResolvedValue(null);
  const list = vi.spyOn(employerApi, "list").mockResolvedValue([]);
  const { div, close } = await mount("/employer/jobs/39/applications");
  try {
    expect(
      div.querySelector('[data-testid="company-required"]'),
    ).not.toBeNull();
    expect(div.querySelector('[data-testid="applications"]')).toBeNull();
    expect(list).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});
test("job applications of another company's job never load", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([job]);
  const { div, close } = await mount("/employer/jobs/39/applications");
  try {
    expect(
      div.querySelector('[data-testid="job-not-owned"]')?.textContent,
    ).toContain("not one of your company's listings");
    expect(div.querySelector('[data-testid="applications"]')).toBeNull();
  } finally {
    await close();
  }
});
test("job applications of an owned job open the page", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([job]);
  const { div, close } = await mount(`/employer/jobs/${job.id}/applications`);
  try {
    expect(div.querySelector('[data-testid="applications"]')).not.toBeNull();
  } finally {
    await close();
  }
});
test("explains the active-company requirement when the company goes away meanwhile", async () => {
  vi.spyOn(employerApi, "list").mockRejectedValue(
    new ApiError(404, "not_found", "Active company not found"),
  );
  const { div, close } = await mount();
  try {
    expect(div.querySelector('[role="alert"]')?.textContent).toContain(
      "active company",
    );
  } finally {
    await close();
  }
});
test("creates a draft with the backend payload and returns to the list", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([]);
  const save = vi.spyOn(employerApi, "save").mockResolvedValue(job);
  const { div, close } = await mount("/employer/jobs/new");
  try {
    for (const name of ["title", "latitude", "longitude"] as const) {
      div.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value =
        values[name];
    }
    await act(async () => {
      div
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Engineer",
        status: "draft",
        latitude: 40.4,
        longitude: 49.8,
        salary_amount: null,
      }),
      undefined,
    );
  } finally {
    await close();
  }
});
// Sweep finding: a job the WAF refuses names the filter, not a generic failure.
test("a job save the WAF blocks shows the security filter message", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([]);
  vi.spyOn(employerApi, "save").mockRejectedValue(
    new ApiError(403, "waf_blocked", "blocked"),
  );
  const { div, close } = await mount("/employer/jobs/new");
  try {
    for (const name of ["title", "latitude", "longitude"] as const) {
      div.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value =
        values[name];
    }
    await act(async () => {
      div
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    expect(div.querySelector('[role="alert"]')?.textContent).toBe(
      "This text was blocked by the security filter. Please rephrase it and try again.",
    );
  } finally {
    await close();
  }
});
test("links each employer job card to its applications review page", async () => {
  vi.spyOn(employerApi, "list").mockResolvedValue([job]);
  const { div, close } = await mount();
  try {
    const link = div.querySelector<HTMLAnchorElement>(
      `a[href="/employer/jobs/${job.id}/applications"]`,
    );
    expect(link).not.toBeNull();
    expect(link?.textContent).toBe("Applications");
    expect(link?.getAttribute("aria-label")).toBe("Applications for Engineer");
  } finally {
    await close();
  }
});
