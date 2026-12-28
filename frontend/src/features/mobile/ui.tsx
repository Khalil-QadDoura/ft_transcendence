import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button, buttonClasses } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { Spinner } from "../../components/Spinner";
import { BackIcon, ChevronIcon } from "./icons";
import { useMobileText } from "./MobileShell";
import { writeRole, type Role } from "./storage";

// Building blocks of Dynamic mode screens. They only arrange the shared components
// (Button, Card, EmptyState, Spinner) and theme tokens; nothing here has its own look.

/** Content widths. "centered": onboarding block; "content": settings, a job; "wide": reused Classic pages. */
export type Width = "centered" | "content" | "wide";
export const widthClasses: Record<Width, string> = {
  centered: "max-w-xl",
  content: "max-w-2xl",
  wide: "max-w-5xl",
};

/** Top bar of every non-tab screen: a back button and an optional title. */
export function ScreenHeader({
  title,
  fallback = "/m",
}: {
  title?: string;
  fallback?: string;
}) {
  const { t } = useMobileText();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-border-subtle bg-paper px-2 md:px-4">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("back")}
        onClick={() =>
          // The first page of a visit has nothing to go back to inside the app.
          void (location.key === "default" ? navigate(fallback) : navigate(-1))
        }
      >
        <BackIcon />
      </Button>
      {title && (
        <span className="flex-1 truncate text-center text-sm font-semibold">
          {title}
        </span>
      )}
      <span className="ms-auto size-11 shrink-0" aria-hidden="true" />
    </header>
  );
}

/** Marker classes of a reused Classic page (mobile.css fits them into the frame). */
const classicClasses = { page: "m-reused", auth: "m-auth" } as const;

/**
 * A screen below a back bar: a content column of the given width.
 *
 * `classic` marks a reused Classic page (a sign-in screen or any other page). Its root
 * then takes the full column width: Classic roots centre themselves with `mx-auto`,
 * and an auto margin in a flex column sizes the item to its content, so a wide table or
 * long line pushed the page past a 360 px screen and it scrolled sideways.
 */
export function Screen({
  title,
  fallback,
  children,
  width = "content",
  classic,
}: {
  title?: string;
  fallback?: string;
  children: ReactNode;
  width?: Width;
  classic?: keyof typeof classicClasses;
}) {
  return (
    <div
      className={`flex min-h-dvh flex-col ${classic ? classicClasses[classic] : ""}`}
    >
      <ScreenHeader title={title} fallback={fallback} />
      <div
        data-testid="screen-content"
        className={`mx-auto flex w-full min-w-0 flex-1 flex-col gap-4 px-4 py-6 md:px-6 ${widthClasses[width]} ${
          width === "centered" ? "justify-center md:py-12" : ""
        } ${classic ? "[&>*]:w-full [&>*]:min-w-0" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Big headline of onboarding screens and a job. */
export function Headline({ children }: { children: ReactNode }) {
  return (
    <h1 className="m-0 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">
      {children}
    </h1>
  );
}

/** A stack of large full-width actions (links or buttons). */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 pt-4">{children}</div>;
}

type RowProps = {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
};

/** A settings row: a Card with icon, title, optional subtitle and chevron. */
export function Row({
  icon,
  title,
  subtitle,
  to,
  onClick,
  disabled,
}: RowProps) {
  const content = (
    <Card className="flex min-h-16 items-center gap-4 px-4 py-3 transition-colors group-hover:border-ink-muted">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-paper-subtle text-ink">
        {icon}
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        {subtitle && <span className="text-xs text-ink-muted">{subtitle}</span>}
      </span>
      <ChevronIcon className="text-ink-muted" width={20} height={20} />
    </Card>
  );
  return to ? (
    <Link className="group block rounded-lg" to={to}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      className="group block w-full cursor-pointer rounded-lg text-start disabled:opacity-50"
      onClick={onClick}
      disabled={disabled}
    >
      {content}
    </button>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-2" aria-label={title}>
      <h2 className="m-0 px-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {title}
      </h2>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

/** What a guest sees on a tab whose data needs a session. */
export function GatePrompt({ role, title }: { role: Role; title?: string }) {
  const { t } = useMobileText();
  const { pathname } = useLocation();
  const next = encodeURIComponent(pathname);
  return (
    <div data-testid="guest-gate">
      <EmptyState
        className="bg-surface py-10"
        title={title ?? t("gateTitle")}
        description={t("gateText")}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              className={buttonClasses({ size: "lg" })}
              to={`/m/register?next=${next}`}
              onClick={() => writeRole(role)}
            >
              {t("signUp")}
            </Link>
            <Link
              className={buttonClasses({ variant: "outline", size: "lg" })}
              to={`/m/login?next=${next}`}
              onClick={() => writeRole(role)}
            >
              {t("logIn")}
            </Link>
          </div>
        }
      />
    </div>
  );
}

/** A centered spinner with a spoken label. */
export function Loading({ label }: { label: string }) {
  return (
    <div className="flex justify-center p-10">
      <Spinner size="lg" label={label} />
    </div>
  );
}

/** An error (role=alert) or a success note (role=status), in the status color tokens. */
export function Notice({
  tone = "danger",
  className = "",
  children,
}: {
  tone?: "danger" | "success";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-md border p-3 text-sm ${
        tone === "danger"
          ? "border-danger/30 bg-danger-subtle text-danger"
          : "border-success/30 bg-success-subtle font-semibold text-success"
      } ${className}`}
    >
      {children}
    </div>
  );
}
