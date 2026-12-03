import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { buttonClasses } from "../../components/Button";
import { CompassIcon } from "./icons";
import { useMobileText } from "./MobileShell";
import { readRole, roleHome } from "./storage";
import { Actions, Headline, Screen } from "./ui";

// Classic screens that Dynamic mode shows as they are, inside its own frame (a back bar
// instead of the Classic header and footer). Their links to Classic paths go through the
// bridge (bridge.ts), so the user stays in Dynamic mode.

/** Sign-in related Classic screens: verify email, forgot/reset password, OAuth callback. */
export function MobileAuthScreen({ children }: { children: ReactNode }) {
  return (
    <Screen classic="auth" width="centered" fallback="/m/login">
      {children}
    </Screen>
  );
}

/** Any other reused Classic page: friends, game, game rules, status. */
export function MobileReused({
  title,
  fallback = "/m/settings",
  children,
}: {
  title: string;
  fallback?: string;
  children: ReactNode;
}) {
  return (
    <Screen title={title} fallback={fallback} classic="page" width="wide">
      {children}
    </Screen>
  );
}

function Placeholder({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  const { t } = useMobileText();
  return (
    <Screen width="centered" fallback={roleHome(readRole())}>
      <span
        className="inline-flex size-16 items-center justify-center rounded-full bg-paper-subtle text-ink-muted"
        aria-hidden="true"
      >
        {icon}
      </span>
      <Headline>{title}</Headline>
      <p className="m-0 text-base leading-relaxed text-ink-muted">{text}</p>
      <Actions>
        <Link
          className={buttonClasses({ size: "xl", block: true })}
          to={roleHome(readRole())}
        >
          {t("goHome")}
        </Link>
      </Actions>
    </Screen>
  );
}

/** Any unknown path under /m: a 404 inside Dynamic mode, not a jump to Classic. */
export function MobileMissing() {
  const { t } = useMobileText();
  return (
    <Placeholder
      icon={<CompassIcon width={32} height={32} />}
      title={t("notFoundTitle")}
      text={t("notFoundText")}
    />
  );
}
