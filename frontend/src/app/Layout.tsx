import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";
import { formatNumber } from "../i18n";
import { useContext, useEffect, useRef, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LogoutButton } from "../features/auth/AuthScreens";
import { SessionContext } from "./session";
import { GAME_RULES_PATH } from "../features/game/rules/paths";
import { writeUiVersion } from "../features/mobile/storage";
export function Layout({
  languageSlot,
  unreadSlot,
}: {
  languageSlot?: ReactNode;
  unreadSlot?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);
  const signedIn = useContext(SessionContext) === "authenticated";
  useEffect(() => {
    const heading = main.current?.querySelector("h1")?.cloneNode(true) as
      HTMLElement | undefined;
    // A visual line break separates words even though textContent omits it.
    heading
      ?.querySelectorAll("br")
      .forEach((lineBreak) => lineBreak.replaceWith(" "));
    const title = heading?.textContent?.replace(/\s+/g, " ").trim();
    document.title = `${title || t("tagline")} · WOZU`;
    if (previousPath.current !== pathname) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    previousPath.current = pathname;
  }, [pathname, i18n.resolvedLanguage, t]);
  return (
    <div className="site-frame">
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <header className="site-header">
        <Link className="wordmark" to="/" aria-label={t("home")}>
          wozu<span>✳</span>
        </Link>
        <nav aria-label={t("navigation")}>
          {[
            ["/jobs", t("discover")],
            ["/friends", t("connect")],
            ["/game", t("play")],
          ].map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="header-tools">
          <span className="language-slot">
            {languageSlot ?? <LanguageSwitcher />}
          </span>
          {/* Below 640px only a phone icon shows (the name stays for screen readers), so
              "Sign in" keeps its row at 360px (#113 review, Zayid's FE-02 header). */}
          <Link
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-sm underline"
            to="/m"
            onClick={() => writeUiVersion("dynamic")}
            data-testid="dynamic-mode-link"
          >
            <svg
              className="sm:hidden"
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
              <path d="M11 18.5h2" />
            </svg>
            <span className="max-sm:sr-only">{t("mobile:dynamicMode")}</span>
          </Link>
          {unreadSlot}
          {signedIn && <LogoutButton />}
          <Link className="button small" to={signedIn ? "/profile" : "/login"}>
            {signedIn ? t("profile") : t("signIn")}{" "}
            <span className="directional-icon" aria-hidden="true">
              ↗
            </span>
          </Link>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <Link className="wordmark" to="/" aria-label={t("home")}>
          wozu<span>✳</span>
        </Link>
        <p>{t("tagline")}</p>
        <nav aria-label={t("legalNavigation")}>
          <Link to="/privacy">{t("privacy")}</Link>
          <Link to="/terms">{t("terms")}</Link>
          <Link to={GAME_RULES_PATH}>{t("gameRules")}</Link>
          <Link to="/employer/jobs">{t("employer:eyebrow")}</Link>
          <Link to="/status">{t("status")}</Link>
        </nav>
        <small>
          © {formatNumber(new Date().getFullYear(), { useGrouping: false })}{" "}
          WOZU
        </small>
      </footer>
    </div>
  );
}
