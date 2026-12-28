import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Navigate,
  Outlet,
  useBlocker,
  useLocation,
  useNavigate,
  type BlockerFunction,
} from "react-router-dom";
import "../../i18n";
import { SessionContext } from "../../app/session";
import { Spinner } from "../../components/Spinner";
import { leavesDynamic, mobilePathFor } from "./bridge";
import { readRole } from "./storage";
import "./mobile.css";

export function useMobileText() {
  return useTranslation("mobile");
}

/** True when the interface is right-to-left (Arabic). */
export function useRtl() {
  const { i18n } = useTranslation();
  return i18n.dir(i18n.resolvedLanguage) === "rtl";
}

// The root of every Dynamic mode screen (/m): full width, the Classic paper background and
// type, no Classic header or footer (the tab bar or rail replaces them). It also keeps
// users inside Dynamic mode when a reused Classic screen links to a Classic path
// (see bridge.ts).
export function MobileShell() {
  const { t } = useMobileText();
  const rtl = useRtl();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<{ to: string; replace: boolean } | null>(null);
  const shouldBlock = useCallback<BlockerFunction>(
    ({ nextLocation, historyAction }) => {
      if (leavesDynamic(nextLocation.state)) return false;
      const to = mobilePathFor(nextLocation.pathname, readRole());
      if (!to) return false;
      pending.current = {
        to: to + nextLocation.search + nextLocation.hash,
        replace: historyAction !== "PUSH",
      };
      return true;
    },
    [],
  );
  const blocker = useBlocker(shouldBlock);
  // useBlocker registers the bridge in effects over two commits (the first picks a key,
  // the second registers the function), and a child's effects run before its parent's:
  // a screen that redirects as soon as it mounts (GuestOnly for a signed-in user, the 42
  // sign-in callback) would leave Dynamic mode before the bridge exists. So the screens
  // mount on the third commit, after this effect has run behind useBlocker's in the
  // second one. It costs two empty frames on the first page of a visit, never later.
  const [commits, setCommits] = useState(0);
  useEffect(() => {
    if (commits < 2) setCommits(commits + 1);
  }, [commits]);
  const bridged = commits === 2;
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    const target = pending.current;
    pending.current = null;
    blocker.reset();
    if (target) void navigate(target.to, { replace: target.replace });
  }, [blocker, navigate]);
  useEffect(() => {
    const heading = root.current?.querySelector("h1")?.textContent?.trim();
    document.title = `${heading || t("tagline")} · WOZU`;
  });
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return (
    <div
      ref={root}
      dir={rtl ? "rtl" : "ltr"}
      data-mode="dynamic"
      className="min-h-dvh bg-paper text-ink"
    >
      {bridged && <Outlet />}
    </div>
  );
}

/** A screen that needs a session: guests go to the start screen of their role first. */
export function MobileSession() {
  const { t } = useMobileText();
  const session = useContext(SessionContext);
  const { pathname, search } = useLocation();
  if (session === "loading")
    return (
      <div className="flex justify-center p-10">
        <Spinner size="lg" label={t("checking")} />
      </div>
    );
  if (session === "anonymous")
    return (
      <Navigate
        replace
        to={`/m/start/${readRole()}?next=${encodeURIComponent(pathname + search)}`}
      />
    );
  return <Outlet />;
}
