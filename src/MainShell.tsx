// src/MainShell.tsx
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar, { type ActivePage } from "./pages/home/components/Sidebar";
import { useAutoLogout } from "./pages/shared/hooks/useAutoLogout";
import { usePmAccess } from "./pages/pm/hooks/usePmAccess";
import {
  canAccessAppPage,
  isProjectGanttAdUser,
} from "./pages/shared/appAccess";
import {
  AppPageLoading,
  AppRouteBoundary,
} from "./pages/shared/components/AppRouteBoundary";

const AssignmentPage = lazy(() => import("./pages/assignment/AssignmentPage"));
const ArchivePage = lazy(() => import("./pages/archive/ArchivePage"));
const PavingSchedulePage = lazy(
  () => import("./pages/paving/PavingSchedulePage"),
);
const VacSchedulePage = lazy(() => import("./pages/vac/VacSchedulePage"));
const WelcomePage = lazy(() => import("./pages/home/WelcomePage"));
const ProjectManagementPage = lazy(
  () => import("./pages/pm/ProjectManagementPage"),
);
const CompanyCamPage = lazy(() => import("./pages/companycam/CompanyCamPage"));
const ProjectGanttPage = lazy(() => import("./pages/gantt/ProjectGanttPage"));
const ReportTrackingPage = lazy(
  () => import("./pages/reports/ReportTrackingPage"),
);

type MainShellProps = {
  actorEmail: string | null;
  actorId: string | null;
  setSubtitle: (subtitle: string) => void;
  initialPage?: ActivePage;
  routedPnl?: React.ReactNode;
  routedPage?: React.ReactNode;
};

const MOBILE_HEADER_OFFSET_CLASS =
  "pt-[calc(env(safe-area-inset-top)+56px)] landscape:pt-[calc(env(safe-area-inset-top)+44px)] md:pt-2 md:landscape:pt-2";

const PAGE_CONFIG: Record<
  ActivePage,
  { path: string; subtitle: string; contentClassName: string }
> = {
  home: {
    path: "/home",
    subtitle: "",
    contentClassName: "h-full w-full overflow-hidden",
  },

  assignment: {
    path: "/assignments",
    subtitle: "Project Personnel Program",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-6 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },
  archive: {
    path: "/archive",
    subtitle: "Archive",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-6 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },
  paving_schedule: {
    path: "/paving-schedule",
    subtitle: "Paving Scheduler",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-6 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },
  vac_schedule: {
    path: "/vac-schedule",
    subtitle: "Vacuum Division Schedule",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-6 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },

  project_management: {
    path: "/project-management",
    subtitle: "Project Management",
    contentClassName:
      "flex-1 w-full flex flex-col overflow-hidden bg-white px-0 pt-0 pb-0",
  },

  companycam: {
    path: "/companycam",
    subtitle: "CompanyCam",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-4 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },

  project_gantt: {
    path: "/project-gantt",
    subtitle: "Project Gantt",
    contentClassName:
      "flex-1 w-full flex flex-col min-h-0 overflow-hidden bg-white px-0 pt-0 pb-0",
  },
  reporting: {
    path: "/reporting",
    subtitle: "Reporting",
    contentClassName: `flex-1 w-full flex flex-col overflow-hidden bg-white px-0 md:px-4 pb-4 ${MOBILE_HEADER_OFFSET_CLASS}`,
  },
};

function pageFromPath(pathname: string): ActivePage {
  if (pathname.startsWith("/pnl/")) return "project_management";
  if (pathname === "/" || pathname === "/home") return "home";
  if (pathname === "/assignments") return "assignment";
  if (pathname === "/archive") return "archive";
  if (pathname === "/paving-schedule") return "paving_schedule";
  if (pathname === "/vac-schedule") return "vac_schedule";
  if (pathname === "/project-management") return "project_management";
  if (pathname === "/companycam") return "companycam";
  if (pathname === "/project-gantt") return "project_gantt";
  if (pathname === "/reporting" || pathname === "/submit-report" || pathname === "/report-tracking") {
    return "reporting";
  }
  return "home";
}

function getIsMobileLikeNow(): boolean {
  if (typeof window === "undefined") return false;
  const coarse =
    window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches ??
    false;
  const small = window.matchMedia?.("(max-width: 767px)")?.matches ?? false;
  return coarse || small;
}

const MOBILE_SIDEBAR_W = 56; // px

export default function MainShell({
  actorEmail,
  actorId,
  setSubtitle,
  initialPage = "home",
  routedPnl,
  routedPage,
}: MainShellProps) {
  const [activePage, setActivePage] = useState<ActivePage>(initialPage);

  const [isMobileLike, setIsMobileLike] = useState<boolean>(() =>
    getIsMobileLikeNow(),
  );

  useAutoLogout();

  const location = useLocation();
  const nav = useNavigate();

  const pm = usePmAccess();

  const isPnlRoute = location.pathname.startsWith("/pnl/");
  const isProjectGanttRoute = location.pathname === "/project-gantt";
  const isPmRoute = location.pathname === "/project-management" || isPnlRoute;

  // OK: Prevent duplicate alerts on re-render
  const lastDeniedPathRef = useRef<string>("");

  useEffect(() => {
    const pageForPath = pageFromPath(location.pathname);
    if (canAccessAppPage(pageForPath, actorEmail)) return;
    nav("/home", { replace: true });
  }, [location.pathname, actorEmail, nav]);

  // OK: Hard-block PM routes if not allowed
  useEffect(() => {
    if (!isPmRoute) return;
    if (pm.loading) return;
    if (!pm.canAccessProjectManagement) {
      nav("/home", { replace: true });
    }
  }, [isPmRoute, pm.loading, pm.canAccessProjectManagement, nav]);

  // OK: Hard-block Project Gantt route if not admin + show small access-denied alert once
  const canAccessProjectGantt = pm.isAdmin || isProjectGanttAdUser(pm.email);

  useEffect(() => {
    if (!isProjectGanttRoute) {
      // reset when leaving route so a future attempt can alert again
      lastDeniedPathRef.current = "";
      return;
    }
    if (pm.loading) return;

    if (!canAccessProjectGantt) {
      // Only show once per attempt (per route entry)
      if (lastDeniedPathRef.current !== "/project-gantt") {
        lastDeniedPathRef.current = "/project-gantt";
        window.alert("Access denied: Project Gantt is admin-only.");
      }
      nav("/home", { replace: true });
    }
  }, [isProjectGanttRoute, pm.loading, canAccessProjectGantt, nav]);

  useEffect(() => {
    if (location.pathname === "/") {
      nav(PAGE_CONFIG.home.path, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    const fromUrl = pageFromPath(location.pathname);
    setActivePage(fromUrl);
  }, [location.pathname]);

  useEffect(() => {
    if (isPnlRoute) {
      setActivePage("project_management");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPnlRoute]);

  useEffect(() => {
    if (isPnlRoute) return;
    const subtitlePage = canAccessAppPage(activePage, actorEmail)
      ? activePage
      : "home";
    setSubtitle(PAGE_CONFIG[subtitlePage]?.subtitle ?? "");
  }, [activePage, actorEmail, setSubtitle, isPnlRoute]);

  const contentClassName = useMemo(() => {
    if (isPnlRoute) return PAGE_CONFIG.project_management.contentClassName;
    if (activePage === "home") return PAGE_CONFIG.home.contentClassName;
    return (
      PAGE_CONFIG[activePage]?.contentClassName ??
      PAGE_CONFIG.assignment.contentClassName
    );
  }, [activePage, isPnlRoute]);

  function handleSelectPage(p: ActivePage) {
    if (!canAccessAppPage(p, actorEmail)) {
      nav("/home");
      return;
    }

    // OK: Prevent selecting PM if not allowed
    if (
      p === "project_management" &&
      !pm.loading &&
      !pm.canAccessProjectManagement
    ) {
      nav("/home");
      return;
    }

    // OK: Prevent selecting Project Gantt if not admin
    const canAccessProjectGantt = pm.isAdmin || isProjectGanttAdUser(pm.email);

    if (p === "project_gantt" && !pm.loading && !canAccessProjectGantt) {
      window.alert("Access denied: Project Gantt is admin-only.");
      nav("/home");
      return;
    }

    setActivePage(p);

    if (isPnlRoute) {
      nav(PAGE_CONFIG[p].path, { replace: true });
      return;
    }

    nav(PAGE_CONFIG[p].path);
  }

  const pageAllowed = canAccessAppPage(activePage, actorEmail);
  const renderPage = pageAllowed ? activePage : "home";
  const showWelcome = renderPage === "home";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mqCoarse = window.matchMedia?.("(hover: none) and (pointer: coarse)");
    const mqSmall = window.matchMedia?.("(max-width: 767px)");

    const update = () => setIsMobileLike(getIsMobileLikeNow());

    update();
    window.addEventListener("resize", update);
    mqCoarse?.addEventListener?.("change", update);
    mqSmall?.addEventListener?.("change", update);

    return () => {
      window.removeEventListener("resize", update);
      mqCoarse?.removeEventListener?.("change", update);
      mqSmall?.removeEventListener?.("change", update);
    };
  }, []);

  useEffect(() => {
    const onToggle = () => {
      // no-op
    };
    const onClose = () => {
      // no-op
    };

    window.addEventListener("ter:toggleSidebar" as any, onToggle);
    window.addEventListener("ter:closeSidebar" as any, onClose);

    return () => {
      window.removeEventListener("ter:toggleSidebar" as any, onToggle);
      window.removeEventListener("ter:closeSidebar" as any, onClose);
    };
  }, []);

  return (
    <div className="w-full flex overflow-hidden bg-[#0a2a5e] h-[100dvh] min-h-[100dvh]">
      {!isMobileLike && (
        <Sidebar
          activePage={renderPage}
          onSelectPage={handleSelectPage}
          actorEmail={actorEmail}
        />
      )}

      {isMobileLike && (
        <div
          className="flex-shrink-0"
          style={{ width: MOBILE_SIDEBAR_W, minWidth: MOBILE_SIDEBAR_W }}
        >
          <Sidebar
            activePage={renderPage}
            onSelectPage={handleSelectPage}
            actorEmail={actorEmail}
            compact
          />
        </div>
      )}

      <div className="flex-1 w-full flex flex-col overflow-hidden min-w-0">
        <AppRouteBoundary resetKey={`${location.pathname}:${renderPage}`}>
          <Suspense fallback={<AppPageLoading />}>
            {showWelcome && (
              <div className={PAGE_CONFIG.home.contentClassName}>
                <WelcomePage actor={actorEmail} />
              </div>
            )}

            {!showWelcome && (
              <div className={contentClassName}>
                {renderPage === "assignment" && (
                  <AssignmentPage
                    actor={actorEmail}
                    setSubtitle={setSubtitle}
                  />
                )}

                {renderPage === "archive" && (
                  <ArchivePage actor={actorEmail} />
                )}

                {renderPage === "paving_schedule" && (
                  <PavingSchedulePage
                    actor={actorEmail}
                    setSubtitle={setSubtitle}
                  />
                )}

                {renderPage === "vac_schedule" && (
                  <VacSchedulePage
                    actor={actorEmail}
                    setSubtitle={setSubtitle}
                  />
                )}

                {renderPage === "project_management" && (
                  <>
                    {isPnlRoute && routedPnl ? (
                      routedPnl
                    ) : (
                      <ProjectManagementPage
                        actorEmail={actorEmail}
                        actorId={actorId}
                      />
                    )}
                  </>
                )}

                {renderPage === "companycam" && (
                  <CompanyCamPage actorEmail={actorEmail} actorId={actorId} />
                )}

                {renderPage === "project_gantt" && (
                  <>
                    {isProjectGanttRoute && routedPage ? (
                      routedPage
                    ) : (
                      <ProjectGanttPage />
                    )}
                  </>
                )}

                {renderPage === "reporting" && <ReportTrackingPage />}
              </div>
            )}
          </Suspense>
        </AppRouteBoundary>
      </div>
    </div>
  );
}
