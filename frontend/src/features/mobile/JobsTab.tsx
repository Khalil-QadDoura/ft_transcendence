import { lazy, Suspense, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { queryKeys } from "../../api/client";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { Tabs } from "../../components/Tabs";
import { useText } from "../../i18n/useText";
import { isWafBlocked, WAF_MESSAGE_KEY } from "../../lib/waf";
import { fetchOpenJobs } from "../jobs/api";
import { JobFilters } from "../jobs/JobFilters";
import type {
  Job,
  JobSchedule,
  JobSearchFilters,
  JobSortBy,
  JobUrgency,
} from "../jobs/types";
import { CloseIcon } from "./icons";
import { useMobileText, useRtl } from "./MobileShell";
import { JobCardLarge, jobGrid } from "./SeekerScreens";
import { TabHeader } from "./TabShell";
import { Loading, Notice } from "./ui";
import { SPLIT_QUERY, useMedia } from "./useWide";

// Leaflet and its CSS are a separate chunk, fetched the first time the map is shown.
const JobsMap = lazy(() => import("./JobsMap"));

// The filters live in the query string, with the same names as Classic's /jobs, so a
// search can be shared and survives a reload or a trip to a job and back.
const keys = [
  "keyword",
  "position",
  "schedule",
  "urgency",
  "salary_min",
  "salary_max",
  "lat",
  "lng",
  "radius_km",
] as const;

function number(value: string | null) {
  if (value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function filtersFrom(params: URLSearchParams): JobSearchFilters {
  return {
    keyword: params.get("keyword") || undefined,
    position: params.get("position") || undefined,
    schedule: (params.get("schedule") as JobSchedule) || undefined,
    urgency: (params.get("urgency") as JobUrgency) || undefined,
    salary_min: number(params.get("salary_min")),
    salary_max: number(params.get("salary_max")),
    lat: number(params.get("lat")),
    lng: number(params.get("lng")),
    radius_km: number(params.get("radius_km")),
    sort_by: (params.get("sort_by") as JobSortBy) || "newest",
  };
}

export function paramsFrom(filters: JobSearchFilters, view: string | null) {
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = filters[key];
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  if (filters.sort_by && filters.sort_by !== "newest")
    params.set("sort_by", filters.sort_by);
  if (view) params.set("view", view);
  return params;
}

type View = "list" | "map";

// /m/seeker/jobs: the open jobs with Classic's filters (keyword, position, schedule,
// urgency, pay, distance and radius) as a list and on a map. Below 1024px a Map | List
// switch picks one (List first); from 1024px both sit side by side. Guests can use it.
export function SeekerJobs() {
  const { t } = useMobileText();
  const { t: tc } = useText();
  const rtl = useRtl();
  const split = useMedia(SPLIT_QUERY);
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFrom(params), [params]);
  const view: View = params.get("view") === "map" ? "map" : "list";
  const [selected, setSelected] = useState<Job | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const userLocation =
    filters.lat !== undefined && filters.lng !== undefined
      ? { lat: filters.lat, lng: filters.lng }
      : null;

  function update(next: JobSearchFilters) {
    setParams(paramsFrom(next, params.get("view")), { replace: true });
  }
  function reset() {
    setParams(paramsFrom({}, params.get("view")), { replace: true });
    setLocationError(null);
  }
  function show(next: View) {
    setParams(paramsFrom(filters, next === "map" ? "map" : null), {
      replace: true,
    });
  }

  // Same geolocation handling as Classic: asked on a tap, 10 s timeout, coarse accuracy,
  // 50 km radius unless one is chosen, nearest first, and the same three messages.
  function locate() {
    if (!navigator.geolocation) {
      setLocationError(tc("jobs.geoNotSupported"));
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        update({
          ...filters,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          radius_km: filters.radius_km || 50,
          sort_by: "nearest",
        });
      },
      (failure) => {
        setLocating(false);
        setLocationError(
          tc(
            failure.code === failure.PERMISSION_DENIED
              ? "jobs.locationPermissionDenied"
              : "jobs.locationUnavailable",
          ),
        );
      },
      { timeout: 10000, enableHighAccuracy: false },
    );
  }

  const jobs = useInfiniteQuery({
    queryKey: queryKeys.jobs.list({ mobile: true, ...filters }),
    queryFn: ({ pageParam }) =>
      fetchOpenJobs({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const items = useMemo(
    () => jobs.data?.pages.flatMap((page) => page.items) ?? [],
    [jobs.data],
  );

  const list = jobs.isPending ? (
    <Loading label={t("loading")} />
  ) : jobs.isError && isWafBlocked(jobs.error) ? (
    // The WAF refused the search text: a retry would send it again, so offer a reset.
    <Notice className="flex flex-wrap items-center justify-between gap-2">
      <p className="m-0">{tc(WAF_MESSAGE_KEY)}</p>
      <Button variant="secondary" size="sm" onClick={reset}>
        {tc("jobs.resetAllFilters")}
      </Button>
    </Notice>
  ) : jobs.isError ? (
    <Notice className="flex flex-wrap items-center justify-between gap-2">
      <p className="m-0">{t("loadError")}</p>
      <Button variant="secondary" size="sm" onClick={() => void jobs.refetch()}>
        {t("retry")}
      </Button>
    </Notice>
  ) : items.length ? (
    <div className="flex flex-col gap-4">
      <ul
        className={
          split ? "m-0 grid list-none gap-3 p-0 xl:grid-cols-2" : jobGrid
        }
        data-testid="jobs-list"
      >
        {items.map((job) => (
          <li key={job.id}>
            <JobCardLarge job={job} />
          </li>
        ))}
      </ul>
      {jobs.hasNextPage && (
        <Button
          variant="secondary"
          className="self-center"
          disabled={jobs.isFetchingNextPage}
          onClick={() => void jobs.fetchNextPage()}
        >
          {jobs.isFetchingNextPage ? t("loading") : tc("jobs.loadMoreJobs")}
        </Button>
      )}
    </div>
  ) : (
    <EmptyState title={t("noJobs")} />
  );

  // `isolate`: Leaflet's panes and controls use z-index 400 to 1000. A stacking context
  // of its own keeps them under the z-30 tab bar and the sticky headers of the shell.
  const map = (
    <div
      data-testid="map-frame"
      className={`relative isolate overflow-hidden rounded-lg border border-border-subtle ${
        split ? "sticky top-20 h-[calc(100dvh-7rem)]" : "h-[65dvh] min-h-80"
      }`}
    >
      <Suspense fallback={<Loading label={t("loading")} />}>
        <JobsMap
          jobs={items}
          userLocation={userLocation}
          radiusKm={filters.radius_km}
          rtl={rtl}
          label={t("mapLabel")}
          zoomIn={t("mapZoomIn")}
          zoomOut={t("mapZoomOut")}
          onSelect={setSelected}
        />
      </Suspense>
      {selected && (
        <div
          className="absolute inset-x-3 bottom-8 z-[1000]"
          data-testid="map-card"
        >
          <JobCardLarge job={selected} />
          <Button
            variant="secondary"
            size="icon"
            className="absolute end-2 top-2"
            aria-label={t("mapCloseJob")}
            onClick={() => setSelected(null)}
          >
            <CloseIcon />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col">
      <TabHeader role="seeker" title={t("jobsTitle")} width="full" />
      <div className="flex w-full flex-1 flex-col gap-4 px-4 py-4 md:px-6">
        <JobFilters
          filters={filters}
          onChange={update}
          onReset={reset}
          userLocation={userLocation}
          onRequestLocation={locate}
          onClearLocation={() => {
            update({
              ...filters,
              lat: undefined,
              lng: undefined,
              radius_km: undefined,
              sort_by: "newest",
            });
            setLocationError(null);
          }}
          locationLoading={locating}
          locationError={locationError}
        />
        {split ? (
          <div
            className="grid grid-cols-2 items-start gap-4"
            data-testid="jobs-split"
          >
            <div>{list}</div>
            {map}
          </div>
        ) : (
          <Tabs
            variant="pill"
            activeTabId={view}
            onTabChange={(id) => show(id as View)}
            tabs={[
              { id: "list", label: t("viewList"), content: list },
              { id: "map", label: t("viewMap"), content: map },
            ]}
          />
        )}
      </div>
    </div>
  );
}
