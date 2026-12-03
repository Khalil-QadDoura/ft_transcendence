import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { queryKeys } from "../../api/client";
import { SessionContext } from "../../app/session";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { MyApplicationsPage } from "../applications/MyApplicationsPage";
import { JobDetailPage } from "../jobs/JobDetailPage";
import { formatSalary } from "../jobs/api";
import type { Job } from "../jobs/types";
import { ProfilePage } from "../profile/ProfilePage";
import { profileApi } from "../profile/api";
import { avatarApi, avatarFileError } from "../profile/avatar";
import {
  BellIcon,
  CameraIcon,
  DocumentIcon,
  GearIcon,
  ListIcon,
  PencilIcon,
  ShieldIcon,
} from "./icons";
import { useMobileText } from "./MobileShell";
import { readRole } from "./storage";
import { TabHeader } from "./TabShell";
import { GatePrompt, Notice, Row, Screen, Section } from "./ui";

/** A job as a Card that is one big link; the grid gives it 1, 2 or 3 columns. */
export function JobCardLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link
      className="group block h-full rounded-lg"
      to={to}
      data-testid="job-card"
    >
      <Card className="flex h-full min-h-32 flex-col gap-1.5 p-5 transition-colors group-hover:border-ink-muted">
        {children}
      </Card>
    </Link>
  );
}

export function JobCardTitle({ children }: { children: string }) {
  return (
    <span
      className="text-lg leading-tight font-semibold"
      data-testid="job-title"
    >
      <bdi>{children}</bdi>
    </span>
  );
}

/** One column on phones, two from 768px, three from 1280px. */
export const jobGrid =
  "m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3";

export function JobCardLarge({ job }: { job: Job }) {
  const { t } = useMobileText();
  const pay = formatSalary(
    job.salary_amount,
    job.salary_currency,
    job.salary_type,
  );
  return (
    <JobCardLink to={`/m/jobs/${job.id}`}>
      <JobCardTitle>{job.title}</JobCardTitle>
      {job.company_name && (
        <span className="text-sm font-medium">
          <bdi>{job.company_name}</bdi>
        </span>
      )}
      <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-muted">
        {job.location && <bdi>{job.location}</bdi>}
        {typeof job.distance_km === "number" && (
          <span>{t("distance", { km: Math.round(job.distance_km) })}</span>
        )}
      </span>
      {pay && (
        <Badge variant="lime" className="mt-auto self-start">
          {pay}
        </Badge>
      )}
    </JobCardLink>
  );
}

// /m/jobs/:id: the job detail and apply flow of Classic mode (JobDetailPage, #47) inside
// the Dynamic frame. Its links to Classic paths (/jobs, /login, /profile, /videos) go
// through the bridge, so the seeker stays in Dynamic mode.
export function MobileJobDetail() {
  return (
    <Screen fallback="/m/seeker/jobs" classic="page" width="wide">
      <JobDetailPage />
    </Screen>
  );
}

/** The content column of a tab, as wide as a Classic profile or settings page. */
export function TabColumn({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:px-6">
      {children}
    </div>
  );
}

export function MobileAlerts({ role }: { role: "seeker" | "employer" }) {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  return (
    <div className="flex flex-1 flex-col">
      <TabHeader role={role} title={t("alertsTitle")} width="content" />
      <TabColumn>
        {session === "authenticated" ? (
          <EmptyState
            className="bg-surface py-12"
            icon={<BellIcon width={32} height={32} />}
            title={t("noAlerts")}
          />
        ) : (
          <GatePrompt role={role} />
        )}
      </TabColumn>
    </div>
  );
}

/** The shared Avatar with a pencil button: picks an image and uploads it. */
export function PhotoPicker({
  src,
  alt,
  name,
  label,
  upload,
  onDone,
}: {
  src?: string | null;
  alt: string;
  /** Initials come from it when there is no picture yet; without it a person icon. */
  name?: string;
  label: string;
  upload: (
    file: File,
    signal: AbortSignal,
    onProgress: (percent: number) => void,
  ) => Promise<void>;
  onDone: () => Promise<unknown>;
}) {
  const { t } = useMobileText();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function pick(file: File | undefined) {
    if (!file) return;
    const problem = avatarFileError(file);
    if (problem) {
      setError(t(problem === "type" ? "photoType" : "photoSize"));
      return;
    }
    setError(null);
    controller.current = new AbortController();
    setProgress(0);
    try {
      await upload(file, controller.current.signal, setProgress);
      await onDone();
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError"))
        setError(t("photoError"));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div className="grid justify-items-center gap-2">
      <div className="relative">
        <Avatar
          key={src ?? ""}
          src={src}
          alt={src ? alt : (name ?? "")}
          size="xl"
        />
        <Button
          variant="secondary"
          size="icon"
          className="absolute -end-4 -bottom-2"
          aria-label={label}
          disabled={progress !== null}
          onClick={() => input.current?.click()}
        >
          <PencilIcon width={18} height={18} />
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      {progress !== null && (
        <p className="m-0 text-sm text-ink-muted" role="status">
          {t("uploading", { percent: progress })}
        </p>
      )}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}

/** Settings and Information rows, shown to guests too (language, Classic mode, legal). */
export function InfoSections({
  withSettings = true,
}: {
  withSettings?: boolean;
}) {
  const { t } = useMobileText();
  return (
    <>
      {withSettings && (
        <Section title={t("generalSettings")}>
          <Row icon={<GearIcon />} title={t("settings")} to="/m/settings" />
        </Section>
      )}
      <Section title={t("information")}>
        <Row icon={<DocumentIcon />} title={t("termsTitle")} to="/m/terms" />
        <Row icon={<ShieldIcon />} title={t("privacyPolicy")} to="/m/privacy" />
      </Section>
    </>
  );
}

export function SeekerProfile() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const cache = useQueryClient();
  const profile = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: ({ signal }) => profileApi.get(signal),
    enabled: session === "authenticated",
    retry: false,
  });
  if (session !== "authenticated")
    return (
      <div className="flex flex-1 flex-col">
        <TabHeader role="seeker" title={t("profileTitle")} width="content" />
        <TabColumn>
          <GatePrompt role="seeker" />
          <InfoSections />
        </TabColumn>
      </div>
    );
  const name = [profile.data?.first_name, profile.data?.last_name]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-1 flex-col">
      <TabHeader role="seeker" title={t("profileTitle")} width="content" />
      <TabColumn>
        <Card className="flex flex-col items-center gap-3 p-6">
          <PhotoPicker
            src={profile.data?.avatar_url}
            alt={t("photo")}
            name={name}
            label={t("changePhoto")}
            upload={avatarApi.upload}
            onDone={() =>
              cache.invalidateQueries({ queryKey: queryKeys.auth.me })
            }
          />
          {name && (
            <p className="m-0 text-xl font-semibold">
              <bdi>{name}</bdi>
            </p>
          )}
        </Card>
        <Section title={t("generalSettings")}>
          <Row
            icon={<CameraIcon />}
            title={t("introVideo")}
            subtitle={t("videoHeadline")}
            to="/m/videos"
          />
          <Row
            icon={<ListIcon />}
            title={t("myApplications")}
            to="/m/seeker/applications"
          />
          <Row icon={<DocumentIcon />} title={t("cv")} to="/m/profile" />
          <Row icon={<GearIcon />} title={t("settings")} to="/m/settings" />
        </Section>
        <InfoSections withSettings={false} />
      </TabColumn>
    </div>
  );
}

/** The CV: the existing profile page (photo, name, position, bio, birth date). */
export function MobileCv() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("cv")}
      fallback={`/m/${readRole()}/profile`}
      classic="page"
      width="wide"
    >
      <ProfilePage />
    </Screen>
  );
}

export function MobileApplications() {
  const { t } = useMobileText();
  return (
    <Screen
      title={t("myApplications")}
      fallback="/m/seeker/profile"
      classic="page"
      width="wide"
    >
      <MyApplicationsPage />
    </Screen>
  );
}
