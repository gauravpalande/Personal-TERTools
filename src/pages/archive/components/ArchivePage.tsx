import { useCallback, useEffect, useMemo, useState } from "react";
import { clearAssignmentProjectCaches } from "../../assignment/assignmentCache";
import type { Project } from "../../assignment/types";
import {
  PageToolbar,
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";
import { ArchiveIconButton } from "../../shared/components/ArchiveIconButton";
import {
  loadForemanEmployeeIds,
  loadArchivedProjects,
  loadArchivedProjectHistory,
  unarchiveAssignmentProject,
} from "../../shared/projectArchiveApi";
import {
  buildArchivedProjectHistoryMap,
  filterArchivedProjectHistoryToEmployeeIds,
  type ArchivedProjectHistoryMap,
} from "./archivePageUtils";

type ArchivePageProps = {
  actor: string | null;
};

function formatArchiveStamp(project: Project) {
  if (!project.archived_at) return null;
  const stamp = new Date(project.archived_at);
  if (Number.isNaN(stamp.getTime())) return project.archived_at;
  return stamp.toLocaleString();
}

export default function ArchivePage({ actor }: ArchivePageProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [historyMap, setHistoryMap] = useState<ArchivedProjectHistoryMap>({});

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const rows = await loadArchivedProjects();
      setProjects(rows);
      const historyRows = await loadArchivedProjectHistory(
        rows.map((project) => project.id),
      );
      const history = buildArchivedProjectHistoryMap(
          rows.map((project) => project.id),
          historyRows,
      );
      const foremanIds = await loadForemanEmployeeIds(
        historyRows
          .filter(
            (row) => String(row.target_type ?? "").trim().toUpperCase() === "EMPLOYEE",
          )
          .map((row) => String(row.target_id ?? "").trim())
          .filter(Boolean),
      );
      setHistoryMap(filterArchivedProjectHistoryToEmployeeIds(history, foremanIds));
    } catch (error: any) {
      console.error("[archive] load error", error);
      setErrorMsg(error?.message ?? "Failed to load archived projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredProjects = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return projects;

    return projects.filter((project) =>
      [project.name, project.description, project.location_address]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [projects, searchText]);

  async function handleUnarchive(project: Project) {
    const projectName = project.name ?? project.id;
    const ok = window.confirm(
      `Unarchive project "${projectName}"?\n\n` +
        "This will place it back on the Assignment page.",
    );
    if (!ok) return;

    try {
      setBusyProjectId(project.id);
      await unarchiveAssignmentProject(project.id);
      clearAssignmentProjectCaches();
      await loadData();
    } catch (error: any) {
      console.error("[archive] unarchive error", error);
      alert(`Failed to unarchive project: ${error?.message ?? error}`);
    } finally {
      setBusyProjectId(null);
    }
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-100 px-3 py-3 md:px-6 md:py-4">
      <PageToolbar
        title="Archive"
        subtitle={
          actor
            ? "Archived assignment projects can be restored here."
            : "Archived assignment projects can be restored here."
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search archived projects..."
          className="w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
        />
      </div>

      {errorMsg ? (
        <StatusBanner
          tone="error"
          actionLabel="Retry"
          onAction={() => {
            void loadData();
          }}
        >
          {errorMsg}
        </StatusBanner>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <StateBlock title="Loading archived projects" tone="loading" />
        ) : filteredProjects.length === 0 ? (
          <StateBlock
            title={
              projects.length === 0
                ? "No archived projects"
                : "No archived projects match that search"
            }
            detail={
              projects.length === 0
                ? "Archived projects will appear here after you archive them from Assignments."
                : "Try a different project name or description."
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => {
              const archivedStamp = formatArchiveStamp(project);
              const projectHistory = historyMap[project.id] ?? {
                employees: [],
                equipment: [],
              };

              return (
                <section
                  key={project.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3 border-b bg-slate-50 px-4 py-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-slate-900">
                        {project.name}
                      </h2>
                      {project.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {project.description}
                        </p>
                      ) : null}
                    </div>

                    <ArchiveIconButton
                      mode="restore"
                      ariaLabel="Unarchive project"
                      disabled={busyProjectId === project.id}
                      onClick={() => {
                        void handleUnarchive(project);
                      }}
                    />
                  </div>

                  <div className="space-y-2 px-4 py-3 text-sm text-slate-700">
                    {project.start_date || project.start_time ? (
                      <div className="flex flex-wrap gap-2">
                        {project.start_date ? (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium">
                            Start Date: {project.start_date}
                          </span>
                        ) : null}
                        {project.start_time ? (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium">
                            Start Time: {project.start_time}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {project.location_address ? (
                      <div className="text-xs">
                        <span className="font-semibold">Location: </span>
                        <span className="whitespace-pre-line">
                          {project.location_address}
                        </span>
                      </div>
                    ) : null}

                    <div className="border-t pt-2 text-xs text-slate-500">
                      <div>
                        Archived: {archivedStamp ?? "Previously archived"}
                      </div>
                      {project.archived_by ? (
                        <div>Archived by: {project.archived_by}</div>
                      ) : null}
                      <div className="mt-1 text-slate-600">
                        Employees and equipment assignments are cleared while archived.
                      </div>
                    </div>

                    <div className="space-y-3 border-t pt-3">
                      <div>
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Past Assigned Foremen
                        </div>
                        {projectHistory.employees.length === 0 ? (
                          <div className="text-xs text-slate-500">
                            No foreman history found in change logs.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {projectHistory.employees.map((employee) => (
                              <span
                                key={employee.id}
                                className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700"
                              >
                                {employee.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Past Assigned Equipment
                        </div>
                        {projectHistory.equipment.length === 0 ? (
                          <div className="text-xs text-slate-500">
                            No equipment history found in change logs.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {projectHistory.equipment.map((equipment) => (
                              <span
                                key={equipment.id}
                                className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700"
                              >
                                {equipment.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
