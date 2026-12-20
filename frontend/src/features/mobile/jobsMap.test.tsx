import { beforeEach, describe, expect, test, vi } from "vitest";
import { act } from "react";
import i18n from "../../i18n";
import { filtersFrom, paramsFrom } from "./JobsTab";
import {
  api,
  click,
  container,
  fetchMock,
  find,
  render,
  requests,
  settle,
  stubWidth,
  where,
} from "./test-helpers";

// /m/seeker/jobs: Classic's filters, a Map | List switch below 1024px (List first) and
// both side by side from 1024px. The OpenStreetMap tiles load only once the map is shown.

const TILES = "tile.openstreetmap.org";

const job = (
  id: number,
  title: string,
  latitude: number,
  longitude: number,
) => ({
  id,
  owner_id: 9,
  company_name: "Acme Cafe",
  title,
  description: "",
  status: "open",
  latitude,
  longitude,
  location: "Al Barsha",
  salary_amount: 4000,
  salary_currency: "AED",
  salary_type: "monthly",
  schedule: "full_time",
  urgency: "normal",
  views_count: 0,
  applications_count: 0,
  created_at: "2026-11-20T00:00:00Z",
});

let nextCursor: number | null = null;

beforeEach(() => {
  nextCursor = null;
  api.handler = (url) => {
    if (url.pathname !== "/api/jobs/open") return undefined;
    return url.searchParams.get("cursor") === "7"
      ? { body: { items: [job(4, "Cook", 25.1, 55.2)], next_cursor: null } }
      : {
          body: {
            items: [
              job(3, "Barista", 25.11, 55.2),
              job(5, "Cashier", 25.2, 55.27),
            ],
            next_cursor: nextCursor,
          },
        };
  };
});

/** Every tile image the page holds, and every request that went to the tile servers. */
function tileTraffic() {
  const images = Array.from(container.querySelectorAll("img")).filter((img) =>
    img.src.includes(TILES),
  );
  const fetched = fetchMock.mock.calls.filter(([input]) =>
    String(input).includes(TILES),
  );
  return images.length + fetched.length;
}

/**
 * The lazy map chunk arrives after a few macrotasks; under load it can take longer.
 * Every test that calls this passes a 15 s timeout, above vitest's 5 s default,
 * so the 10 s budget below always runs out first and fails with a clear message.
 */
async function waitForMap() {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (container.querySelector(".leaflet-container")) return;
    await settle(1);
  }
  throw new Error("the map never mounted");
}

function marker(title: string) {
  const found = container.querySelector<HTMLElement>(
    `.leaflet-marker-icon[title="${title}"]`,
  );
  if (!found) throw new Error(`No marker "${title}"`);
  return found;
}

describe("jobs tab: list and map", () => {
  test("a guest gets List first on a phone, and no tile is loaded", async () => {
    stubWidth(false);
    await render("/m/seeker/jobs");
    expect(container.querySelector('[data-testid="jobs-list"]')).not.toBeNull();
    expect(find('[role="tab"]', "List").getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(container.querySelector('[data-testid="jobs-map"]')).toBeNull();
    expect(container.querySelector(".leaflet-container")).toBeNull();
    expect(tileTraffic()).toBe(0);
  });

  test("Map shows the OpenStreetMap layer with its attribution and the markers", async () => {
    stubWidth(false);
    const router = await render("/m/seeker/jobs");
    await click(find('[role="tab"]', "Map"));
    await waitForMap();
    expect(router.state.location.search).toBe("?view=map");
    expect(container.querySelector('[data-testid="jobs-list"]')).toBeNull();
    expect(container.textContent).toContain("© OpenStreetMap contributors");
    expect(
      container
        .querySelector('[data-testid="jobs-map"]')!
        .getAttribute("aria-label"),
    ).toBe("Jobs on the map");
    expect(marker("Barista")).toBeTruthy();
    expect(marker("Cashier")).toBeTruthy();
    // The same measure that is 0 in List view sees the tiles here.
    expect(tileTraffic()).toBeGreaterThan(0);
  }, 15_000);

  test("marker icons are bundled, not fetched from a CDN", async () => {
    await render("/m/seeker/jobs?view=map");
    await waitForMap();
    const src = marker("Barista").getAttribute("src")!;
    expect(src).toMatch(/marker-icon/);
    expect(src).not.toMatch(/^https?:/);
    expect(src).not.toMatch(/unpkg|cdnjs|jsdelivr/);
  }, 15_000);

  test("a marker opens a small card, and the card opens the job in Dynamic mode", async () => {
    const router = await render("/m/seeker/jobs?view=map");
    await waitForMap();
    expect(container.querySelector('[data-testid="map-card"]')).toBeNull();
    await click(marker("Cashier"));
    const card = container.querySelector('[data-testid="map-card"]')!;
    expect(card.textContent).toContain("Cashier");
    const link = card.querySelector<HTMLAnchorElement>("a")!;
    expect(link.getAttribute("href")).toBe("/m/jobs/5");
    // The close button hides the card; a second marker click brings it back.
    await click(card.querySelector('button[aria-label="Close the job card"]')!);
    expect(container.querySelector('[data-testid="map-card"]')).toBeNull();
    await click(marker("Cashier"));
    await click(
      container.querySelector<HTMLAnchorElement>('[data-testid="map-card"] a')!,
    );
    expect(where(router)).toBe("/m/jobs/5");
  }, 15_000);

  test("the map frame isolates its stacking context, so Leaflet stays under the tab bar", async () => {
    stubWidth(false);
    await render("/m/seeker/jobs?view=map");
    await waitForMap();
    const frame = container.querySelector('[data-testid="map-frame"]')!;
    expect(frame.contains(container.querySelector(".leaflet-container"))).toBe(
      true,
    );
    expect(frame.classList).toContain("isolate");
    // The tab bar sits outside the frame, above it in the shell's own context.
    expect(frame.contains(container.querySelector("nav"))).toBe(false);
  }, 15_000);

  test("from 1024px the list and the map sit side by side, with no switch", async () => {
    stubWidth(true, true);
    await render("/m/seeker/jobs");
    await waitForMap();
    expect(
      container.querySelector('[data-testid="jobs-split"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-testid="jobs-list"]')).not.toBeNull();
    expect(container.querySelector('[role="tablist"]')).toBeNull();
  }, 15_000);

  test("in Arabic the zoom buttons and the attribution swap sides", async () => {
    await act(() => i18n.changeLanguage("ar"));
    await render("/m/seeker/jobs?view=map");
    await waitForMap();
    expect(
      container.querySelector(
        ".leaflet-top.leaflet-right .leaflet-control-zoom",
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        ".leaflet-bottom.leaflet-left .leaflet-control-attribution",
      ),
    ).not.toBeNull();
  }, 15_000);

  test("in English the zoom buttons are top left and the attribution bottom right", async () => {
    await render("/m/seeker/jobs?view=map");
    await waitForMap();
    expect(
      container.querySelector(
        ".leaflet-top.leaflet-left .leaflet-control-zoom",
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        ".leaflet-bottom.leaflet-right .leaflet-control-attribution",
      ),
    ).not.toBeNull();
  }, 15_000);
});

describe("jobs tab: filters as in Classic", () => {
  test("the position and radius in the address go to GET /api/jobs/open", async () => {
    await render(
      "/m/seeker/jobs?lat=25.2&lng=55.27&radius_km=10&sort_by=nearest",
    );
    const [input] = requests("GET", "/api/jobs/open")[0];
    const query = new URL(String(input), "http://localhost").searchParams;
    expect(query.get("lat")).toBe("25.2");
    expect(query.get("lng")).toBe("55.27");
    expect(query.get("radius_km")).toBe("10");
    expect(query.get("sort_by")).toBe("nearest");
  });

  test("Use my location asks the browser, then searches 50 km around the user", async () => {
    const getCurrentPosition = vi.fn((done: PositionCallback) =>
      done({
        coords: { latitude: 25.1, longitude: 55.2 },
      } as GeolocationPosition),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition },
    });
    const router = await render("/m/seeker/jobs");
    await click(
      container.querySelector(
        `button[aria-label="${i18n.t("jobs.useMyLocationAria", { ns: "screens" })}"]`,
      )!,
    );
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("lat")).toBe("25.1");
    expect(params.get("radius_km")).toBe("50");
    expect(params.get("sort_by")).toBe("nearest");
    expect(where(router)).toBe("/m/seeker/jobs");
  });

  test("Load more asks for the next page and adds it to the list", async () => {
    nextCursor = 7;
    await render("/m/seeker/jobs");
    await click(find("button", i18n.t("jobs.loadMoreJobs", { ns: "screens" })));
    expect(
      requests("GET", "/api/jobs/open").some(([input]) =>
        String(input).includes("cursor=7"),
      ),
    ).toBe(true);
    expect(container.querySelectorAll('[data-testid="job-card"]')).toHaveLength(
      3,
    );
  });

  test("filters and the view survive a round trip through the address", () => {
    const filters = filtersFrom(
      new URLSearchParams(
        "keyword=cafe&radius_km=25&lat=1&lng=2&sort_by=nearest",
      ),
    );
    expect(filters).toMatchObject({
      keyword: "cafe",
      radius_km: 25,
      lat: 1,
      lng: 2,
      sort_by: "nearest",
    });
    expect(paramsFrom(filters, "map").toString()).toBe(
      "keyword=cafe&lat=1&lng=2&radius_km=25&sort_by=nearest&view=map",
    );
    expect(filtersFrom(new URLSearchParams("radius_km=abc")).radius_km).toBe(
      undefined,
    );
  });

  // Sweep finding: a search the WAF refuses must not be resent by Retry.
  test("a search the WAF blocks offers a filter reset, not a retry", async () => {
    const list = api.handler;
    api.handler = () => undefined;
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/api/jobs/open" && url.searchParams.has("keyword"))
        return new Response("<html><title>403 Forbidden</title></html>", {
          status: 403,
          headers: { "Content-Type": "text/html" },
        });
      const reply = list(url, {}) ?? { status: 404, body: {} };
      return new Response(JSON.stringify(reply.body), {
        status: reply.status ?? 200,
        headers: { "content-type": "application/json" },
      });
    });
    const router = await render("/m/seeker/jobs?keyword=%3Cscript%3E");
    await settle();
    expect(container.textContent).toContain(
      "This text was blocked by the security filter. Please rephrase it and try again.",
    );
    expect(container.textContent).not.toContain("Retry");
    await click(find("button", "Reset all filters"));
    await settle();
    expect(router.state.location.search).toBe("");
    expect(container.querySelector('[data-testid="jobs-list"]')).not.toBeNull();
    expect(requests("GET", "/api/jobs/open").length).toBe(2);
  });
});
