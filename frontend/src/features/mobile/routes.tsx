import type { ReactNode } from "react";
import { Navigate, type RouteObject } from "react-router-dom";
import { Layout } from "../../app/Layout";
import { GuestOnly } from "../../app/session";
import { ForgotPassword, ResetPassword } from "../account/AccountPages";
import { OAuthCallback, VerifyEmail } from "../auth/AuthScreens";
import { GameLobbyPage } from "../game/GameLobbyPage";
import { GameRoomPage } from "../game/GameRoomPage";
import { GameRulesPage } from "../game/rules/GameRulesPage";
import { FriendsPage } from "../people/FriendsPage";
import { StatusPage } from "../status/StatusPage";
import {
  EmployerHr,
  EmployerJobList,
  EmployerProfile,
  MobileCompany,
  MobileJobApplications,
  MobileJobForm,
  MobilePublicProfile,
} from "./EmployerScreens";
import { MobileSession, MobileShell } from "./MobileShell";
import {
  ClassicHome,
  DynamicAware,
  MobileAuth,
  MobileHome,
  MobileLegal,
  MobileStart,
  MobileVideoIntro,
  MobileWelcome,
} from "./Onboarding";
import {
  MobileAccount,
  MobileChats,
  MobileSettings,
  MobileVideoRecord,
  MobileVideoUpload,
} from "./OtherScreens";
import { MobileAuthScreen, MobileMissing, MobileReused } from "./ReusedScreens";
import {
  MobileAlerts,
  MobileApplications,
  MobileCv,
  MobileJobDetail,
  SeekerProfile,
} from "./SeekerScreens";
import { SeekerJobs } from "./JobsTab";
import { TabShell } from "./TabShell";
import { useMobileText } from "./MobileShell";

/** A reused Classic page with a translated title in the back bar. */
function Reused({
  titleKey,
  fallback,
  children,
}: {
  titleKey: string;
  fallback?: string;
  children: ReactNode;
}) {
  const { t } = useMobileText();
  return (
    <MobileReused title={t(titleKey)} fallback={fallback}>
      {children}
    </MobileReused>
  );
}

// Dynamic mode under /m, plus the Classic pages that send visitors who chose Dynamic mode
// to their /m twin: "/" and the pages that links from outside the app open (email
// verification, password reset, the 42 sign-in callback). router.tsx spreads this before
// the classic block, so these routes win the tie with the classic ones of the same path.
// Every scenario of Classic mode has a screen here (frontend/docs/dynamic-mode.md).
export const mobileRoutes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <ClassicHome /> },
      {
        path: "verify-email",
        element: (
          <DynamicAware to="/m/verify-email">
            <VerifyEmail />
          </DynamicAware>
        ),
      },
      {
        path: "reset-password",
        element: (
          <DynamicAware to="/m/reset-password">
            <ResetPassword />
          </DynamicAware>
        ),
      },
      {
        path: "oauth/callback",
        element: (
          <DynamicAware to="/m/oauth/callback">
            <OAuthCallback />
          </DynamicAware>
        ),
      },
    ],
  },
  {
    path: "/m",
    element: <MobileShell />,
    children: [
      { index: true, element: <MobileHome /> },
      { path: "welcome", element: <MobileWelcome /> },
      { path: "start/:role", element: <MobileStart /> },
      { path: "terms", element: <MobileLegal kind="terms" /> },
      { path: "privacy", element: <MobileLegal kind="privacy" /> },
      { path: "video", element: <MobileVideoIntro /> },
      { path: "jobs/:id", element: <MobileJobDetail /> },
      { path: "settings", element: <MobileSettings /> },
      {
        path: "verify-email",
        element: (
          <MobileAuthScreen>
            <VerifyEmail />
          </MobileAuthScreen>
        ),
      },
      {
        path: "oauth/callback",
        element: (
          <MobileAuthScreen>
            <OAuthCallback />
          </MobileAuthScreen>
        ),
      },
      {
        path: "forgot-password",
        element: (
          <MobileAuthScreen>
            <ForgotPassword />
          </MobileAuthScreen>
        ),
      },
      {
        path: "reset-password",
        element: (
          <MobileAuthScreen>
            <ResetPassword />
          </MobileAuthScreen>
        ),
      },
      {
        path: "status",
        element: (
          <Reused titleKey="systemStatus">
            <StatusPage />
          </Reused>
        ),
      },
      {
        path: "game/rules",
        element: (
          <Reused titleKey="gameRules">
            <GameRulesPage />
          </Reused>
        ),
      },
      {
        element: <GuestOnly />,
        children: [
          {
            path: "login",
            element: <MobileAuth key="login" mode="login" />,
          },
          {
            path: "register",
            element: <MobileAuth key="register" mode="register" />,
          },
        ],
      },
      {
        path: "seeker",
        element: <TabShell role="seeker" />,
        children: [
          { index: true, element: <Navigate replace to="jobs" /> },
          { path: "jobs", element: <SeekerJobs /> },
          { path: "chats", element: <MobileChats role="seeker" /> },
          { path: "chats/:id", element: <MobileChats role="seeker" /> },
          { path: "alerts", element: <MobileAlerts role="seeker" /> },
          { path: "profile", element: <SeekerProfile /> },
        ],
      },
      {
        path: "employer",
        element: <TabShell role="employer" />,
        children: [
          { index: true, element: <Navigate replace to="hr" /> },
          { path: "hr", element: <EmployerHr /> },
          { path: "chats", element: <MobileChats role="employer" /> },
          { path: "chats/:id", element: <MobileChats role="employer" /> },
          { path: "jobs", element: <EmployerJobList /> },
          { path: "alerts", element: <MobileAlerts role="employer" /> },
          { path: "profile", element: <EmployerProfile /> },
        ],
      },
      {
        element: <MobileSession />,
        children: [
          { path: "videos", element: <MobileVideoRecord /> },
          { path: "video/upload", element: <MobileVideoUpload /> },
          { path: "profile", element: <MobileCv /> },
          { path: "seeker/applications", element: <MobileApplications /> },
          { path: "company", element: <MobileCompany /> },
          { path: "company/new", element: <MobileCompany creating /> },
          { path: "employer/jobs/new", element: <MobileJobForm /> },
          { path: "employer/jobs/:id/edit", element: <MobileJobForm /> },
          { path: "users/:id", element: <MobilePublicProfile /> },
          { path: "settings/account", element: <MobileAccount /> },
          {
            path: "friends",
            element: (
              <Reused titleKey="friends">
                <FriendsPage />
              </Reused>
            ),
          },
          {
            path: "game",
            element: (
              <Reused titleKey="game">
                <GameLobbyPage />
              </Reused>
            ),
          },
          {
            path: "game/rooms/:id",
            element: (
              <Reused titleKey="game" fallback="/m/game">
                <GameRoomPage />
              </Reused>
            ),
          },
          {
            path: "employer/jobs/:id/applications",
            element: <MobileJobApplications />,
          },
        ],
      },
      { path: "*", element: <MobileMissing /> },
    ],
  },
];
