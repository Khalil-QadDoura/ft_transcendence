// Shared set-up of the Dynamic mode tests: the real routes in a memory router, a fake
// session, and fetch answered by api.handler. Importing this file registers the hooks.
import { afterEach, beforeEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import i18n from "../../i18n";
import { routes } from "../../app/router";
import { SessionContext } from "../../app/session";
import { SPLIT_QUERY, WIDE_QUERY } from "./useWide";

export type Session = "anonymous" | "authenticated" | "loading";
export type Reply = { status?: number; body?: unknown };
export type Handler = (url: URL, init: RequestInit) => Reply | undefined;

let root: Root;
export let container: HTMLDivElement;
/** Answers the API calls of a test; undefined means 404 (and an empty samples list). */
export const api: { handler: Handler } = { handler: () => undefined };
export const fetchMock = vi.fn();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

export const company = {
  id: 1,
  owner_user_id: 5,
  name: "Acme Cafe",
  status: "active",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

function respond({ status = 200, body = null }: Reply) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  api.handler = () => undefined;
  fetchMock.mockReset();
  fetchMock.mockImplementation(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/samples/manifest.json")
        return respond(api.handler(url, init) ?? { body: { videos: [] } });
      return respond(api.handler(url, init) ?? { status: 404, body: {} });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  await i18n.changeLanguage("en");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

export async function settle(rounds = 6) {
  for (let i = 0; i < rounds; i += 1)
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

export async function render(path: string, session: Session = "anonymous") {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await act(() =>
    root.render(
      <QueryClientProvider client={queries}>
        <SessionContext value={session}>
          <RouterProvider router={router} />
        </SessionContext>
      </QueryClientProvider>,
    ),
  );
  await settle();
  return router;
}

export function where(router: Awaited<ReturnType<typeof render>>) {
  return router.state.location.pathname;
}

export function find(selector: string, text: string) {
  const match = Array.from(
    container.querySelectorAll<HTMLElement>(selector),
  ).find((element) => element.textContent?.trim() === text);
  if (!match) throw new Error(`No ${selector} with text "${text}"`);
  return match;
}

export async function click(element: Element) {
  await act(async () => (element as HTMLElement).click());
  await settle();
}

export function requests(method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => {
    const url = new URL(String(input), "http://localhost");
    return (
      url.pathname === path &&
      ((init as RequestInit)?.method ?? "GET") === method
    );
  });
}

/**
 * Pretends the window is at least 768px wide (or narrower) for useWide, and with split
 * at least 1024px, where the jobs tab shows the list and the map side by side.
 */
export function stubWidth(wide: boolean, split = false) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches:
        (query === WIDE_QUERY && wide) || (query === SPLIT_QUERY && split),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

export const dynamicRoot = '[data-mode="dynamic"]';
