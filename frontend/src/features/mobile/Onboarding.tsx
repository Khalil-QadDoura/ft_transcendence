import { useContext, type ReactNode } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { SessionContext } from "../../app/session";
import { buttonClasses } from "../../components/Button";
import { Card } from "../../components/Card";
import { AuthForm } from "../auth/AuthScreens";
import { LegalPage } from "../legal/LegalPage";
import { Welcome } from "../home/Welcome";
import { CameraIcon, PersonIcon } from "./icons";
import { useMobileText } from "./MobileShell";
import { useSamples } from "./samples";
import {
  isRole,
  readRole,
  readUiVersion,
  roleHome,
  writeRole,
  type Role,
} from "./storage";
import { Actions, Headline, Screen } from "./ui";
import { VideoFeed } from "./VideoFeed";

const primary = buttonClasses({ size: "xl", block: true });
const secondary = buttonClasses({
  variant: "secondary",
  size: "xl",
  block: true,
});
const outline = buttonClasses({ variant: "outline", size: "xl", block: true });

/** "/" of Classic mode: visitors who chose Dynamic mode go to /m. */
export function ClassicHome() {
  return readUiVersion() === "dynamic" ? (
    <Navigate replace to="/m" />
  ) : (
    <Welcome />
  );
}

/**
 * A Classic page that a link from outside the app opens (the email verification and
 * password reset links, the 42 sign-in callback). Visitors who chose Dynamic mode get
 * its Dynamic twin, with the token in the query or hash kept.
 */
export function DynamicAware({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  const { search, hash } = useLocation();
  return readUiVersion() === "dynamic" ? (
    <Navigate replace to={{ pathname: to, search, hash }} />
  ) : (
    children
  );
}

// /m: a full-height feed of sample videos (never real users' videos) on the ink backdrop,
// the wordmark, the account button and the two calls to action. With no samples it is
// the ink backdrop with the wordmark and the buttons. On wide screens the video is a
// centered 9:16 frame (VideoFeed) and the buttons stay centered under it.
export function MobileHome() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const samples = useSamples();
  const videos = (samples.data ?? []).map((video) => ({
    ...video,
    key: video.src,
  }));
  return (
    <div className="relative h-dvh overflow-hidden bg-ink text-paper">
      <h1 className="sr-only">{t("homeTitle")}</h1>
      <div className="absolute inset-0">
        <VideoFeed
          videos={videos}
          label={t("samplesLabel")}
          captionClassName="pb-44"
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between bg-linear-to-b from-ink/70 to-transparent px-4 py-3 md:px-8">
        <p
          className="pointer-events-auto m-0 text-2xl font-extrabold tracking-tight"
          data-testid="wordmark"
        >
          WOZU
        </p>
        <Link
          className={`${buttonClasses({ variant: "secondary", size: "icon" })} pointer-events-auto`}
          to={
            session === "authenticated"
              ? `/m/${readRole()}/profile`
              : "/m/welcome"
          }
          aria-label={t("account")}
        >
          <PersonIcon />
        </Link>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-40 bg-linear-to-t from-ink/80 to-transparent px-4 pt-12 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
          {/* On the ink backdrop the primary action is lime, as on the Classic hero. */}
          <Link
            className={buttonClasses({
              variant: "lime",
              size: "xl",
              block: true,
            })}
            to="/m/video"
          >
            <CameraIcon />
            {t("createVideo")}
          </Link>
          <Link
            className={buttonClasses({
              variant: "secondary",
              size: "lg",
              block: true,
            })}
            to="/m/start/employer"
            onClick={() => writeRole("employer")}
          >
            {t("hireStaff")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function MobileWelcome() {
  const { t } = useMobileText();
  return (
    <Screen width="centered">
      <Headline>{t("welcomeTitle")}</Headline>
      <Actions>
        <Link className={primary} to="/m/start/seeker">
          {t("findJob")}
        </Link>
        <Link className={secondary} to="/m/start/employer">
          {t("hireEmployee")}
        </Link>
        <p className="m-0 mt-2 text-center text-xs leading-relaxed text-ink-muted">
          {t("agreeBefore")}
          <Link className="text-ink underline" to="/m/terms">
            {t("termsLink")}
          </Link>
          {t("agreeMiddle")}
          <Link className="text-ink underline" to="/m/privacy">
            {t("privacyLink")}
          </Link>
          {t("agreeAfter")}
        </p>
      </Actions>
    </Screen>
  );
}

/** Where sign-in should land: the ?next= the screen was opened with, or the role's home. */
function useNext(role: Role) {
  const [params] = useSearchParams();
  const next = params.get("next");
  return next?.startsWith("/m") && !next.startsWith("//")
    ? next
    : roleHome(role);
}

// /m/start/seeker and /m/start/employer: sign up, log in, or look around as a guest.
export function MobileStart() {
  const { t } = useMobileText();
  const { role } = useParams();
  const valid = isRole(role) ? role : "seeker";
  const next = encodeURIComponent(useNext(valid));
  if (!isRole(role)) return <Navigate replace to="/m/welcome" />;
  const remember = () => writeRole(role);
  return (
    <Screen fallback="/m/welcome" width="centered">
      <Headline>
        {t(role === "seeker" ? "seekerHeadline" : "employerHeadline")}
      </Headline>
      {role === "employer" && (
        <p className="m-0 text-xl font-semibold text-ink-muted">
          {t("employerSubhead")}
        </p>
      )}
      <Actions>
        <Link
          className={primary}
          to={`/m/register?next=${next}`}
          onClick={remember}
        >
          {t("signUp")}
        </Link>
        <Link
          className={secondary}
          to={`/m/login?next=${next}`}
          onClick={remember}
        >
          {t("logIn")}
        </Link>
        <Link
          className={`${buttonClasses({ variant: "ghost", size: "lg", block: true })} underline underline-offset-4`}
          to={roleHome(role)}
          onClick={remember}
        >
          {t("continueGuest")}
        </Link>
      </Actions>
    </Screen>
  );
}

/** The existing email sign-up and sign-in form, inside the Dynamic frame. */
export function MobileAuth({ mode }: { mode: "login" | "register" }) {
  return (
    <Screen classic="auth" width="centered">
      <AuthForm mode={mode} />
    </Screen>
  );
}

// /m/video: what a video resume is, and the three ways on.
export function MobileVideoIntro() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const guest = session !== "authenticated";
  const gate = `/m/start/seeker?next=${encodeURIComponent("/m/video")}`;
  return (
    <Screen title={t("videoTitle")} width="centered">
      <span
        className="inline-flex size-16 items-center justify-center rounded-full bg-lime text-ink"
        aria-hidden="true"
      >
        <CameraIcon width={32} height={32} />
      </span>
      <Headline>{t("videoHeadline")}</Headline>
      <p className="m-0 text-base leading-relaxed text-ink-muted">
        {t("videoHint")}
      </p>
      <Card className="p-4 text-sm leading-relaxed">
        <p className="m-0 mb-1 font-semibold">{t("exampleTitle")}</p>
        <p className="m-0 text-ink-muted">{t("exampleText")}</p>
      </Card>
      <Actions>
        <Link
          className={primary}
          to={guest ? gate : "/m/videos"}
          onClick={() => writeRole("seeker")}
        >
          {t("takeVideo")}
        </Link>
        <Link
          className={secondary}
          to={guest ? gate : "/m/video/upload"}
          onClick={() => writeRole("seeker")}
        >
          {t("uploadVideo")}
        </Link>
        {/* Same as "Continue without registration" on the seeker start screen. */}
        <Link
          className={outline}
          to={roleHome("seeker")}
          onClick={() => writeRole("seeker")}
        >
          {t("continueWithoutVideo")}
        </Link>
      </Actions>
    </Screen>
  );
}

export function MobileLegal({ kind }: { kind: "privacy" | "terms" }) {
  return (
    <Screen classic="page" width="wide">
      <LegalPage kind={kind} />
    </Screen>
  );
}
