import {
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { SessionContext } from "../../app/session";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import {
  BellIcon,
  BriefcaseIcon,
  BuildingIcon,
  ChatIcon,
  PeopleIcon,
  PersonIcon,
} from "./icons";
import { useMobileText, useRtl } from "./MobileShell";
import { roleHome, writeRole, type Role } from "./storage";
import { widthClasses, type Width } from "./ui";
import { useCompany } from "./useCompany";
import { useWide } from "./useWide";

type Tab = { path: string; label: string; icon: ReactNode };

function useTabs(role: Role): Tab[] {
  const { t } = useMobileText();
  return role === "seeker"
    ? [
        { path: "jobs", label: t("tabJobs"), icon: <BriefcaseIcon /> },
        { path: "chats", label: t("tabChats"), icon: <ChatIcon /> },
        { path: "alerts", label: t("tabAlerts"), icon: <BellIcon /> },
        { path: "profile", label: t("tabProfile"), icon: <PersonIcon /> },
      ]
    : [
        { path: "hr", label: t("tabHr"), icon: <PeopleIcon /> },
        { path: "chats", label: t("tabChats"), icon: <ChatIcon /> },
        { path: "jobs", label: t("tabJobs"), icon: <BriefcaseIcon /> },
        { path: "alerts", label: t("tabAlerts"), icon: <BellIcon /> },
        { path: "profile", label: t("tabProfile"), icon: <PersonIcon /> },
      ];
}

// The frame of the seeker and employer tabs. Narrow (< 768px): the routed tab content and
// a bottom tab bar. Wide: a vertical rail with icon and label on the inline-start side
// (left, or right in Arabic: the row follows dir) and the content using the rest of the
// width. Remembering the role here means a direct link to /m/employer/... also switches it.
export function TabShell({ role }: { role: Role }) {
  const { t } = useMobileText();
  const rtl = useRtl();
  const wide = useWide();
  const tabs = useTabs(role);
  useEffect(() => writeRole(role), [role]);
  const items = tabs.map((tab) => (
    <NavLink
      key={tab.path}
      to={`/m/${role}/${tab.path}`}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-1 rounded-md px-1 text-xs transition-colors ${
          wide ? "py-3" : "min-w-0 flex-1 py-2"
        } ${
          isActive
            ? "font-semibold text-ink"
            : "text-ink-muted hover:bg-paper-subtle hover:text-ink"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`inline-flex items-center justify-center rounded-full px-4 py-1 ${
              isActive ? "bg-lime" : ""
            }`}
          >
            {tab.icon}
          </span>
          <span className="max-w-full truncate">{tab.label}</span>
        </>
      )}
    </NavLink>
  ));
  const nav = (
    <nav
      aria-label={t("tabsLabel")}
      dir={rtl ? "rtl" : "ltr"}
      data-testid={wide ? "tabrail" : "tabbar"}
      className={
        wide
          ? "flex flex-col gap-1"
          : "fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)]"
      }
    >
      {items}
    </nav>
  );
  if (wide)
    return (
      <div className="flex min-h-dvh" data-role={role}>
        <aside className="sticky top-0 flex h-dvh w-24 shrink-0 flex-col gap-6 border-e border-border bg-surface px-2 py-4">
          <Link
            to="/m"
            className="text-center text-xl font-extrabold tracking-tight"
          >
            WOZU
          </Link>
          {nav}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </div>
      </div>
    );
  return (
    <div className="flex min-h-dvh flex-col" data-role={role}>
      <div className="flex flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </div>
      {nav}
    </div>
  );
}

/** Header of a tab screen: the role switch at the start, the title, optional actions. */
export function TabHeader({
  role,
  title,
  width = "wide",
  children,
}: {
  role: Role;
  title: string;
  width?: Width | "full";
  children?: ReactNode;
}) {
  const { t } = useMobileText();
  const [open, setOpen] = useState(false);
  // Modal re-runs its focus effect when onClose changes, so it must be stable.
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border-subtle bg-paper">
        <div
          className={`mx-auto flex min-h-16 w-full items-center gap-3 px-4 md:px-6 ${
            width === "full" ? "" : widthClasses[width]
          }`}
        >
          <Button
            variant="secondary"
            size="icon"
            aria-label={t(role === "seeker" ? "roleSeeker" : "roleEmployer")}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            data-testid="role-button"
          >
            {role === "seeker" ? <PersonIcon /> : <BuildingIcon />}
          </Button>
          <h1 className="m-0 min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          {children}
        </div>
      </header>
      {/* Outside the sticky header, so the tab bar cannot paint over the sheet. */}
      {open && <RoleSheet role={role} onClose={close} />}
    </>
  );
}

// Sheet that switches between job seeker and employer: the shared Modal, docked to the
// bottom edge on narrow screens. The role is only UI state (localStorage); switching to
// company without a company opens company creation.
export function RoleSheet({
  role,
  onClose,
}: {
  role: Role;
  onClose: () => void;
}) {
  const { t } = useMobileText();
  const navigate = useNavigate();
  const session = useContext(SessionContext);
  const company = useCompany();
  const [busy, setBusy] = useState(false);
  const target: Role = role === "seeker" ? "employer" : "seeker";
  async function switchRole() {
    writeRole(target);
    if (target === "seeker" || session !== "authenticated") {
      onClose();
      void navigate(roleHome(target));
      return;
    }
    setBusy(true);
    try {
      const current = company.data ?? (await company.refetch()).data ?? null;
      onClose();
      void navigate(current ? roleHome("employer") : "/m/company/new");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t("switchTitle")}
      size="sm"
      placement="sheet"
    >
      <div
        className="flex flex-col gap-2 pb-[env(safe-area-inset-bottom)]"
        data-testid="role-sheet"
      >
        <Button
          size="xl"
          block
          isLoading={busy}
          onClick={() => void switchRole()}
        >
          {t(target === "employer" ? "switchToCompany" : "switchToSeeker")}
        </Button>
        <Button variant="ghost" size="lg" block onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
    </Modal>
  );
}
