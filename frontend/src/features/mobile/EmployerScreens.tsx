import { useContext, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { queryKeys } from "../../api/client";
import { SessionContext } from "../../app/session";
import { Badge } from "../../components/Badge";
import { Button, buttonClasses } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { Tabs } from "../../components/Tabs";
import { CompanyPage } from "../companies/CompanyPage";
import { companyLogoApi } from "../companies/api";
import { createDirectConversation } from "../conversations/api";
import { employerApi } from "../employer/api";
import { EmployerApplicationsPage } from "../applications/EmployerApplicationsPage";
import { OwnedJobGate } from "../employer/CompanyGate";
import { EmployerJobs } from "../employer/EmployerJobs";
import { formatSalary } from "../jobs/api";
import { PublicProfile } from "../people/PublicProfile";
import { mobileApi } from "./api";
import {
  BuildingIcon,
  ChatIcon,
  GearIcon,
  PersonIcon,
  PlusIcon,
  ResumeIcon,
} from "./icons";
import { useMobileText } from "./MobileShell";
import {
  InfoSections,
  JobCardLink,
  JobCardTitle,
  jobGrid,
  PhotoPicker,
  TabColumn,
} from "./SeekerScreens";
import { TabHeader } from "./TabShell";
import { useSamples } from "./samples";
import { writeRole } from "./storage";
import { GatePrompt, Loading, Notice, Row, Screen, Section } from "./ui";
import { useCompany } from "./useCompany";
import { FeedAction, VideoFeed, type FeedVideo } from "./VideoFeed";

/** The HR tab fills the screen above the tab bar (narrow) or the whole height (wide). */
const feedTab =
  "flex h-[calc(100dvh-4.5rem-env(safe-area-inset-bottom))] flex-col md:h-dvh";

// HR: a signed-in employer swipes through candidates' posted videos. A guest sees the
// sample videos instead (never real users), and both buttons lead to sign-up first.
export function EmployerHr() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const company = useCompany();
  if (session === "authenticated") {
    if (company.isPending)
      return (
        <div className={feedTab}>
          <TabHeader role="employer" title={t("candidates")} width="full" />
          <Loading label={t("loading")} />
        </div>
      );
    if (company.data === null) return <Navigate replace to="/m/company/new" />;
    return <CandidateFeed />;
  }
  return <GuestCandidates />;
}

function FeedButtons({
  resume,
  message,
  busy,
}: {
  resume: { to: string } | { onClick: () => void };
  message: () => void;
  busy?: boolean;
}) {
  const { t } = useMobileText();
  return (
    <>
      <FeedAction
        label={t("resume")}
        icon={<ResumeIcon />}
        {...("to" in resume ? { to: resume.to } : { onClick: resume.onClick })}
      />
      <FeedAction
        label={t("message")}
        icon={<ChatIcon />}
        variant="lime"
        disabled={busy}
        onClick={message}
      />
    </>
  );
}

function CandidateFeed() {
  const { t } = useMobileText();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const feed = useQuery({
    queryKey: ["mobile", "feed"],
    queryFn: ({ signal }) => mobileApi.feed(signal),
    retry: false,
  });
  const message = useMutation({
    mutationFn: (userId: number) => createDirectConversation(userId),
    onSuccess: async (conversation) => {
      await cache.invalidateQueries({ queryKey: queryKeys.chat.conversations });
      void navigate(`/m/employer/chats/${conversation.id}`);
    },
  });
  const videos: (FeedVideo & { userId: number })[] = (
    feed.data?.items ?? []
  ).map((item) => ({
    key: String(item.id),
    src: item.signed_url,
    name: item.author_name || t("candidate"),
    position: item.author_position,
    userId: item.user_id,
  }));
  return (
    <div className={feedTab}>
      <TabHeader role="employer" title={t("candidates")} width="full" />
      {feed.isPending ? (
        <Loading label={t("loading")} />
      ) : feed.isError ? (
        <div className="p-4 md:p-6">
          <Notice className="flex flex-wrap items-center justify-between gap-2">
            <p className="m-0">{t("loadError")}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void feed.refetch()}
            >
              {t("retry")}
            </Button>
          </Notice>
        </div>
      ) : videos.length ? (
        <div className="min-h-0 flex-1">
          <VideoFeed
            videos={videos}
            label={t("candidatesLabel")}
            actions={(video) => {
              const userId = (video as (typeof videos)[number]).userId;
              return (
                <FeedButtons
                  resume={{ to: `/m/users/${userId}` }}
                  busy={message.isPending}
                  message={() => message.mutate(userId)}
                />
              );
            }}
          />
        </div>
      ) : (
        <div className="p-4 md:p-6">
          <EmptyState
            className="bg-surface"
            icon={<ResumeIcon width={32} height={32} />}
            title={t("noCandidates")}
          />
        </div>
      )}
      {message.isError && (
        <div className="fixed inset-x-4 top-20 z-40 mx-auto max-w-md">
          <Notice>{t("messageError")}</Notice>
        </div>
      )}
    </div>
  );
}

function GuestCandidates() {
  const { t } = useMobileText();
  const navigate = useNavigate();
  const samples = useSamples();
  const gate = () => {
    writeRole("employer");
    void navigate("/m/start/employer");
  };
  const videos = (samples.data ?? []).map((video) => ({
    ...video,
    key: video.src,
  }));
  return (
    <div className={`${feedTab} ${videos.length ? "bg-ink" : ""}`}>
      <TabHeader role="employer" title={t("candidates")} width="full" />
      {samples.isPending ? (
        <Loading label={t("loading")} />
      ) : videos.length ? (
        <div className="min-h-0 flex-1">
          <VideoFeed
            videos={videos}
            label={t("samplesLabel")}
            actions={() => (
              <FeedButtons resume={{ onClick: gate }} message={gate} />
            )}
          />
        </div>
      ) : (
        <div className="p-4 md:p-6">
          <GatePrompt role="employer" title={t("noCandidates")} />
        </div>
      )}
    </div>
  );
}

type Segment = "open" | "closed";

// My jobs: Open | Closed over GET /jobs/mine. Jobs are "open" or "draft" in the backend
// (there is no "closed" status), so Closed lists the jobs that are not open.
export function EmployerJobList() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const [segment, setSegment] = useState<Segment>("open");
  // GET /jobs/mine answers 404 without a company (a red console line), so ask
  // GET /companies/me first and load the jobs only for a company owner.
  const company = useCompany();
  const jobs = useQuery({
    queryKey: ["employer", "jobs"],
    queryFn: ({ signal }) => employerApi.list(signal),
    enabled: session === "authenticated" && !!company.data,
    retry: false,
  });
  if (session !== "authenticated")
    return (
      <div className="flex flex-1 flex-col">
        <TabHeader role="employer" title={t("myJobs")} width="content" />
        <TabColumn>
          <GatePrompt role="employer" />
        </TabColumn>
      </div>
    );
  const shown = (jobs.data ?? []).filter((job) =>
    segment === "open" ? job.status === "open" : job.status !== "open",
  );
  const list =
    company.isSuccess && !company.data ? (
      <EmptyState
        title={t("noCompanyJobs")}
        action={
          <Link className={buttonClasses({ size: "lg" })} to="/m/company/new">
            {t("company:createCta")}
          </Link>
        }
      />
    ) : company.isError || jobs.isError ? (
      <EmptyState title={t("loadError")} />
    ) : jobs.isPending ? (
      <Loading label={t("loading")} />
    ) : shown.length ? (
      <ul className={jobGrid}>
        {shown.map((job) => {
          const pay = formatSalary(
            job.salary_amount,
            job.salary_currency,
            job.salary_type,
          );
          return (
            <li key={job.id} className="grid grid-rows-[1fr_auto] gap-2">
              <JobCardLink to={`/m/employer/jobs/${job.id}/edit`}>
                <JobCardTitle>{job.title}</JobCardTitle>
                {job.location && (
                  <span className="text-sm text-ink-muted">
                    <bdi>{job.location}</bdi>
                  </span>
                )}
                <span className="text-sm text-ink-muted">
                  {t("applicants", { count: job.applications_count })}
                </span>
                {pay && (
                  <Badge variant="lime" className="mt-auto self-start">
                    {pay}
                  </Badge>
                )}
              </JobCardLink>
              <Link
                className={buttonClasses({ variant: "secondary", size: "sm" })}
                to={`/m/employer/jobs/${job.id}/applications`}
                aria-label={t("jobApplicationsNamed", { title: job.title })}
              >
                {t("jobApplications")}
              </Link>
            </li>
          );
        })}
      </ul>
    ) : (
      <EmptyState
        title={t(segment === "open" ? "noOpenJobs" : "noClosedJobs")}
      />
    );
  return (
    <div className="flex flex-1 flex-col">
      <TabHeader role="employer" title={t("myJobs")} width="full">
        <Link
          className={buttonClasses({ size: "sm" })}
          to="/m/employer/jobs/new"
        >
          <PlusIcon width={18} height={18} />
          {t("newJob")}
        </Link>
      </TabHeader>
      <div className="w-full px-4 py-4 md:px-6" aria-label={t("jobFilter")}>
        <Tabs
          variant="pill"
          activeTabId={segment}
          onTabChange={(id) => setSegment(id as Segment)}
          tabs={(["open", "closed"] as const).map((value) => ({
            id: value,
            label: t(value === "open" ? "segmentOpen" : "segmentClosed"),
            content: list,
          }))}
        />
      </div>
    </div>
  );
}

/** The existing create/edit job form, inside the Dynamic frame. */
export function MobileJobForm() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("myJobs")}
      fallback="/m/employer/jobs"
      classic="page"
      width="wide"
    >
      <EmployerJobs />
    </Screen>
  );
}

/** Applicants of one job: Ahmad's EmployerApplicationsPage (#99) inside the Dynamic frame. */
export function MobileJobApplications() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("jobApplicationsTitle")}
      fallback="/m/employer/jobs"
      classic="page"
      width="wide"
    >
      <OwnedJobGate>
        <EmployerApplicationsPage />
      </OwnedJobGate>
    </Screen>
  );
}

export function EmployerProfile() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const company = useCompany();
  const cache = useQueryClient();
  if (session !== "authenticated")
    return (
      <div className="flex flex-1 flex-col">
        <TabHeader role="employer" title={t("profileTitle")} width="content" />
        <TabColumn>
          <GatePrompt role="employer" />
          <InfoSections />
        </TabColumn>
      </div>
    );
  return (
    <div className="flex flex-1 flex-col">
      <TabHeader role="employer" title={t("profileTitle")} width="content" />
      <TabColumn>
        <Card className="flex flex-col items-center gap-3 p-6">
          {company.data ? (
            <PhotoPicker
              src={company.data.logo_url}
              alt={t("logo")}
              name={company.data.name}
              label={t("changeLogo")}
              upload={companyLogoApi.upload}
              onDone={() =>
                cache.invalidateQueries({ queryKey: queryKeys.companies.me })
              }
            />
          ) : (
            <span
              className="inline-flex size-16 items-center justify-center rounded-full border border-border bg-paper-subtle text-ink-muted"
              aria-hidden="true"
            >
              <BuildingIcon />
            </span>
          )}
          {company.data && (
            <p className="m-0 text-xl font-semibold">
              <bdi>{company.data.name}</bdi>
            </p>
          )}
        </Card>
        <Section title={t("generalSettings")}>
          <Row icon={<BuildingIcon />} title={t("company")} to="/m/company" />
          <Row icon={<PersonIcon />} title={t("myProfile")} to="/m/profile" />
          <Row icon={<GearIcon />} title={t("settings")} to="/m/settings" />
        </Section>
        <InfoSections withSettings={false} />
      </TabColumn>
    </div>
  );
}

/** The existing company page (create or edit). On /m/company/new it adds "Continue". */
export function MobileCompany({ creating = false }: { creating?: boolean }) {
  const { t } = useMobileText();
  const company = useCompany();
  return (
    <Screen
      title={t("company")}
      fallback="/m/employer/profile"
      classic="page"
      width="wide"
    >
      <CompanyPage />
      {creating && company.data && (
        <div className="sticky bottom-0 border-t border-border-subtle bg-paper py-3">
          <Link
            className={buttonClasses({ size: "xl", block: true })}
            to="/m/employer/hr"
            onClick={() => writeRole("employer")}
          >
            {t("continue")}
          </Link>
        </div>
      )}
    </Screen>
  );
}

export function MobilePublicProfile() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("resume")}
      fallback="/m/employer/hr"
      classic="page"
      width="wide"
    >
      <PublicProfile />
    </Screen>
  );
}
