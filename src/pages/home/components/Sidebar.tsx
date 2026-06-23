import { useEffect, useMemo, useState } from "react";
import { usePmAccess } from "../../pm/hooks/usePmAccess";
import { isProjectGanttAdUser } from "../../shared/appAccess";
import { isLimitedPavingUser } from "../../shared/appAccess";

export type ActivePage =
  | "home"
  | "assignment"
  | "archive"
  | "paving_schedule"
  | "vac_schedule"
  | "project_management"
  | "companycam"
  | "project_gantt"
  | "reporting";

type SidebarProps = {
  activePage: ActivePage;
  onSelectPage: (p: ActivePage) => void;
  actorEmail?: string | null;
  compact?: boolean;
};

type SidebarItem = {
  key: ActivePage;
  label: string;
  icon: React.ReactNode;
};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function useIsCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia?.("(hover: none) and (pointer: coarse)");
    const update = () => setCoarse(!!mq?.matches);
    update();
    mq?.addEventListener?.("change", update);
    return () => mq?.removeEventListener?.("change", update);
  }, []);

  return coarse;
}

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia?.("(min-width: 768px)");
    const update = () => setDesktop(!!mq?.matches);
    update();
    mq?.addEventListener?.("change", update);
    return () => mq?.removeEventListener?.("change", update);
  }, []);

  return desktop;
}

function Icon({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <span
      className={cx(
        "grid place-items-center",
        "h-10 w-10 rounded-2xl",
        active ? "bg-white text-[#0a2a5e] shadow-sm" : "text-white",
      )}
    >
      {children}
    </span>
  );
}

function GridIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function CalendarIcon({ variant }: { variant?: "check" | "truck" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18" />
      <path d="M8 2v4M16 2v4" />
      {variant === "check" && <path d="M8 14l2 2 4-5" />}
      {variant === "truck" && (
        <>
          <path d="M7 14h6" />
          <path d="M15 14h2l2 2v2h-4" />
          <circle cx="8" cy="18" r="1" />
          <circle cx="17" cy="18" r="1" />
        </>
      )}
      {!variant && <path d="M7 14h10" />}
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3h6a2 2 0 0 1 2 2v2H7V5a2 2 0 0 1 2-2z" />
      <rect x="6" y="6" width="12" height="15" rx="2" />
      <path d="M9 11h6M9 15h6M9 19h6" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" />
      <path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      <path d="M9 12h6" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 6h10" />
      <path d="M18 6h2" />
      <path d="M4 12h6" />
      <path d="M14 12h6" />
      <path d="M4 18h14" />
      <circle cx="14" cy="12" r="1.8" />
      <circle cx="14" cy="6" r="1.8" />
      <circle cx="10" cy="18" r="1.8" />
    </svg>
  );
}

function ReportIcon({ variant }: { variant?: "track" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v5h5" />
      {variant === "track" ? (
        <>
          <path d="M8 13h6" />
          <path d="M8 17h8" />
          <path d="M16 12l1 1 2-3" />
        </>
      ) : (
        <>
          <path d="M9 12h6" />
          <path d="M9 16h4" />
          <path d="M17 17h.01" />
        </>
      )}
    </svg>
  );
}

function SidebarButton({
  item,
  selected,
  effectiveCompact,
  onSelect,
}: {
  item: SidebarItem;
  selected: boolean;
  effectiveCompact: boolean;
  onSelect: (page: ActivePage) => void;
}) {
  const rowBase = effectiveCompact
    ? "h-12 w-12 rounded-2xl grid place-items-center"
    : "w-full rounded-2xl flex items-center gap-3 px-3 py-2";

  const rowBg = effectiveCompact
    ? "hover:bg-white/10"
    : selected
      ? "bg-white/10"
      : "hover:bg-white/10";

  return (
    <button
      type="button"
      onClick={() => onSelect(item.key)}
      className={cx(rowBase, rowBg, "transition-colors")}
      aria-current={selected ? "page" : undefined}
      title={effectiveCompact ? item.label : undefined}
    >
      <Icon active={selected}>{item.icon}</Icon>

      {!effectiveCompact && (
        <span
          className={cx(
            "text-sm font-medium",
            selected ? "text-white" : "text-white/90",
          )}
        >
          {item.label}
        </span>
      )}
    </button>
  );
}

export default function Sidebar({
  activePage,
  onSelectPage,
  actorEmail,
  compact,
}: SidebarProps) {
  const isDesktop = useIsDesktop();
  const isCoarse = useIsCoarsePointer();
  const pm = usePmAccess();
  const limitedPavingUser = isLimitedPavingUser(actorEmail);

  const baseCompact = compact ?? true;
  const [hoverExpand, setHoverExpand] = useState(false);

  const effectiveCompact =
    baseCompact && !(hoverExpand && isDesktop && !isCoarse);

  const widthClass = effectiveCompact ? "w-[56px]" : "w-[240px]";

  const items = useMemo(() => {
    const base: SidebarItem[] = [
      { key: "assignment", label: "Assignments", icon: <GridIcon /> },
      {
        key: "paving_schedule",
        label: "Paving Schedule",
        icon: <CalendarIcon variant="check" />,
      },
      {
        key: "vac_schedule",
        label: "Vac Scheduler",
        icon: <CalendarIcon variant="truck" />,
      },
      { key: "companycam", label: "CompanyCam", icon: <CameraIcon /> },
    ];

    if (limitedPavingUser) {
      return base.filter((item) => item.key === "paving_schedule");
    }

    if (pm.canAccessProjectManagement) {
      base.splice(2, 0, {
        key: "project_management",
        label: "Project Mgmt",
        icon: <ClipboardIcon />,
      });
    }

    if (pm.isAdmin || isProjectGanttAdUser(pm.email)) {
      base.push({
        key: "project_gantt",
        label: "Project Gantt",
        icon: <SlidersIcon />,
      });
    }

    base.push({
      key: "reporting",
      label: "Reporting",
      icon: <ReportIcon variant="track" />,
    });

    return base;
  }, [limitedPavingUser, pm.canAccessProjectManagement, pm.isAdmin, pm.email]);

  const archiveItem = useMemo<SidebarItem>(
    () => ({
      key: "archive",
      label: "Archive",
      icon: <ArchiveIcon />,
    }),
    [],
  );

  const goHome = () => onSelectPage("home");

  return (
    <aside
      className={cx(
        "h-full bg-[#0a2a5e] text-white flex flex-col",
        "border-r border-white/10",
        "transition-[width] duration-200 ease-out",
        widthClass,
      )}
      onMouseEnter={() => setHoverExpand(true)}
      onMouseLeave={() => setHoverExpand(false)}
    >
      <div className={cx("pt-4 pb-3", effectiveCompact ? "px-0" : "px-3")}>
        <button
          type="button"
          onClick={goHome}
          className={cx(
            "w-full rounded-2xl transition-colors",
            effectiveCompact
              ? "p-0 hover:bg-white/10 focus-visible:bg-white/10"
              : "px-2 py-2 hover:bg-white/10 focus-visible:bg-white/10",
          )}
          aria-label="Go to Home"
          title="Home"
        >
          <div
            className={cx(
              "flex items-center",
              effectiveCompact ? "justify-center" : "gap-3",
            )}
          >
            <div className="h-11 w-11 rounded-full bg-white/10 grid place-items-center border border-white/10">
              <span className="text-xs font-semibold tracking-wide">TR</span>
            </div>

            {!effectiveCompact && (
              <div className="min-w-0 text-left">
                <div className="text-sm font-semibold leading-tight">
                  T. E. Roberts
                </div>
                <div className="text-[11px] text-white/70">Tools</div>
              </div>
            )}
          </div>
        </button>
      </div>

      <nav
        className={cx(
          "flex-1 flex flex-col",
          effectiveCompact ? "px-0" : "px-3",
        )}
      >
        <div
          className={cx(
            "flex flex-col",
            effectiveCompact ? "items-center gap-2" : "gap-1",
          )}
        >
          {items.map((item) => (
            <SidebarButton
              key={item.key}
              item={item}
              selected={activePage === item.key}
              effectiveCompact={effectiveCompact}
              onSelect={onSelectPage}
            />
          ))}
        </div>

        {!effectiveCompact && pm.loading && (
          <div className="mt-3 px-2 text-[11px] text-white/60">
            Checking access...
          </div>
        )}

        {!limitedPavingUser && (
          <div
            className={cx(
              "mt-auto pt-4",
              baseCompact
                ? "pb-[calc(env(safe-area-inset-bottom)+56px)]"
                : "pb-[calc(env(safe-area-inset-bottom)+12px)]",
              effectiveCompact && "mx-auto",
            )}
          >
            <SidebarButton
              item={archiveItem}
              selected={activePage === archiveItem.key}
              effectiveCompact={effectiveCompact}
              onSelect={onSelectPage}
            />
          </div>
        )}
      </nav>
    </aside>
  );
}
