import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAssignmentData } from "../../assignment/useAssignmentData";
import { ProjectPhotoSection } from "./ProjectPhotoSection";
import { supabase } from "../../../supabaseClient";
import {
  AppDialog,
  PageToolbar,
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";
import {
  getCompanyCamSignedUrls,
  type SignedUrlVariant,
} from "./signedUrlCache";

type CompanyCamPageProps = {
  actorEmail: string | null;
  actorId: string | null;
};

type ProjectLike = {
  id: string;
  name?: string | null;
  description?: string | null;
  address?: string | null;
  job_address?: string | null;
  jobsite_address?: string | null;
  street?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
};

type ProjectPhotoSummaryRow = {
  project_id: string;
  photo_count: number;
  file_count: number;
  latest_at: string | null;
  recent_users: string[] | null;
  preview_paths: string[] | null;
  cover_path: string | null;
};

type ProjectRowSummary = {
  projectId: string;
  photoCount: number;
  fileCount: number;
  latestAt: string | null;
  recentUsers: string[];
  previewPaths: string[];
  previewUrls: Array<string | null>;
  coverUrl: string | null;
  coverPath: string | null;
};

async function createSignedUrls(
  paths: string[],
  variant: SignedUrlVariant = "preview",
) {
  return getCompanyCamSignedUrls(paths, variant);
}

function getProjectSubtitle(project: ProjectLike) {
  const fullAddress =
    project.jobsite_address ||
    project.job_address ||
    project.address ||
    [
      project.street,
      [project.city, project.state].filter(Boolean).join(", "),
      project.zip,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

  return fullAddress || project.description || "";
}

function getProjectLocationAddress(project: ProjectLike) {
  return (
    project.jobsite_address ||
    project.job_address ||
    project.address ||
    [
      project.street,
      [project.city, project.state].filter(Boolean).join(", "),
      project.zip,
    ]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    null
  );
}

function formatRelativeTime(value?: string | null) {
  if (!value) return "No uploads yet";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No uploads yet";

  const diffMs = date.getTime() - Date.now();
  const diffMin = Math.round(diffMs / (1000 * 60));
  const absMin = Math.abs(diffMin);

  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  if (absMin < 60) return `Last updated ${rtf.format(diffMin, "minute")}`;

  const diffHours = Math.round(diffMin / 60);
  if (Math.abs(diffHours) < 24) {
    return `Last updated ${rtf.format(diffHours, "hour")}`;
  }

  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) {
    return `Last updated ${rtf.format(diffDays, "day")}`;
  }

  return `Last updated ${date.toLocaleString([], {
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function initialsFromLabel(label: string) {
  const parts = label
    .split(/[\s@._-]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function StatBlock({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="min-w-[64px]">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="text-[22px] leading-6 font-semibold text-slate-900">
        {value}
      </div>
    </div>
  );
}

function PreviewThumb({ src, alt }: { src?: string | null; alt: string }) {
  return (
    <div className="h-[86px] w-[86px] sm:h-[96px] sm:w-[96px] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
      {src ? (
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div className="h-full w-full flex items-center justify-center text-[11px] text-slate-400">
          Preview
        </div>
      )}
    </div>
  );
}

function ProjectRow({
  project,
  summary,
  onOpen,
}: {
  project: ProjectLike;
  summary?: ProjectRowSummary;
  onOpen: () => void;
}) {
  const subtitle = getProjectSubtitle(project);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:border-slate-300 transition p-3 sm:p-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center gap-3 xl:gap-4">
        <div className="shrink-0">
          <div className="h-[92px] w-[98px] sm:h-[100px] sm:w-[108px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
            {summary?.coverUrl ? (
              <img
                src={summary.coverUrl}
                alt={`${project.name ?? "Project"} cover`}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[11px] text-slate-500 px-2 text-center">
                No cover
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-lg sm:text-[30px] font-semibold text-slate-900 leading-tight truncate">
            {project.name || "Untitled Project"}
          </div>

          {subtitle ? (
            <div className="text-sm sm:text-base text-slate-700 truncate mt-1">
              {subtitle}
            </div>
          ) : null}

          <div className="text-xs sm:text-sm text-slate-500 mt-2">
            {formatRelativeTime(summary?.latestAt)}
          </div>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-4 sm:gap-6 xl:gap-8">
          <StatBlock label="Photos" value={summary?.photoCount ?? 0} />
          <StatBlock label="Files" value={summary?.fileCount ?? 0} />

          <div>
            <div className="text-[11px] text-slate-500 mb-1">Recent Users</div>
            <div className="flex items-center gap-1.5">
              {(summary?.recentUsers ?? []).slice(0, 3).map((user) => (
                <div
                  key={user}
                  className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[11px] font-semibold text-slate-700"
                  title={user}
                >
                  {initialsFromLabel(user)}
                </div>
              ))}

              {(summary?.recentUsers?.length ?? 0) === 0 ? (
                <div className="text-xs text-slate-400">-</div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto xl:overflow-visible pb-1 xl:pb-0">
          {(summary?.previewPaths ?? []).slice(0, 4).map((_, idx) => (
            <PreviewThumb
              key={`${project.id}-preview-${idx}`}
              src={summary?.previewUrls?.[idx] ?? null}
              alt={`${project.name ?? "Project"} preview ${idx + 1}`}
            />
          ))}

          {(summary?.previewPaths?.length ?? 0) === 0 ? (
            <div className="h-[86px] w-[86px] sm:h-[96px] sm:w-[96px] rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[11px] text-slate-400 shrink-0">
              No photos
            </div>
          ) : null}
        </div>
      </div>
    </button>
  );
}

function ProjectModal({
  project,
  actorEmail,
  actorId,
  onClose,
  onMediaChanged,
}: {
  project: ProjectLike;
  actorEmail: string | null;
  actorId: string | null;
  onClose: () => void;
  onMediaChanged: () => void;
}) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <AppDialog
      open
      onClose={onClose}
      title={project.name || "Project"}
      subtitle={getProjectSubtitle(project)}
      widthClassName="max-w-6xl"
      overlayClassName="z-[150] bg-black/60 p-0 sm:p-4"
      bodyClassName="min-h-0 overflow-hidden bg-slate-100 p-3 sm:p-4"
    >
      <ProjectPhotoSection
        projectId={project.id}
        projectName={project.name ?? ""}
        projectSubtitle={getProjectSubtitle(project)}
        projectLocationAddress={getProjectLocationAddress(project)}
        actorEmail={actorEmail}
        actorId={actorId}
        onMediaChanged={onMediaChanged}
      />
    </AppDialog>
  );
}

export default function CompanyCamPage({
  actorEmail,
  actorId,
}: CompanyCamPageProps) {
  const data = useAssignmentData();
  const { projects, loading, errorMsg } = data;

  const [selectedProject, setSelectedProject] = useState<ProjectLike | null>(
    null,
  );
  const [summaryByProject, setSummaryByProject] = useState<
    Record<string, ProjectRowSummary>
  >({});
  const [loadingSummary, setLoadingSummary] = useState(false);

  const sortedProjects = useMemo(() => {
    return [...((projects ?? []) as ProjectLike[])].sort((a, b) =>
      String(a?.name ?? "").localeCompare(String(b?.name ?? "")),
    );
  }, [projects]);

  const refreshSummaries = useCallback(async () => {
    const projectIds = sortedProjects.map((p) => p.id).filter(Boolean);
    if (projectIds.length === 0) {
      setSummaryByProject({});
      return;
    }

    setLoadingSummary(true);

    try {
      const { data: summaryRows, error: summaryError } = await supabase
        .from("project_photo_summary")
        .select(
          `
          project_id,
          photo_count,
          file_count,
          latest_at,
          recent_users,
          preview_paths,
          cover_path
        `,
        )
        .in("project_id", projectIds);

      if (summaryError) throw summaryError;

      const rows = (summaryRows ?? []) as ProjectPhotoSummaryRow[];
      const nextSummary: Record<string, ProjectRowSummary> = {};
      const allPreviewPaths = new Set<string>();

      for (const row of rows) {
        const previewPaths = (row.preview_paths ?? []).slice(0, 4);

        for (const path of previewPaths) {
          allPreviewPaths.add(path);
        }

        nextSummary[row.project_id] = {
          projectId: row.project_id,
          photoCount: row.photo_count ?? 0,
          fileCount: row.file_count ?? 0,
          latestAt: row.latest_at ?? null,
          recentUsers: row.recent_users ?? [],
          previewPaths,
          previewUrls: previewPaths.map(() => null),
          coverUrl: null,
          coverPath: row.cover_path ?? null,
        };
      }

      // Fallback only for projects missing summary rows
      const missingProjectIds = projectIds.filter((id) => !nextSummary[id]);

      if (missingProjectIds.length > 0) {
        const { data: metaRows, error: metaError } = await supabase
          .from("project_photos")
          .select(
            `
            project_id,
            storage_path,
            original_filename,
            mime_type,
            created_at,
            created_by_name,
            created_by_email
          `,
          )
          .in("project_id", missingProjectIds)
          .order("created_at", { ascending: false });

        if (metaError) throw metaError;

        const rowsByProject = new Map<string, any[]>();
        for (const row of metaRows ?? []) {
          const arr = rowsByProject.get(row.project_id) ?? [];
          arr.push(row);
          rowsByProject.set(row.project_id, arr);
        }

        for (const projectId of missingProjectIds) {
          const items = [...(rowsByProject.get(projectId) ?? [])];

          const photoItems = items.filter(
            (item) =>
              item.mime_type?.startsWith("image/") ||
              !!item.original_filename?.match(
                /\.(png|jpg|jpeg|gif|webp|bmp|tiff|svg)$/i,
              ),
          );

          const fileItems = items.filter(
            (item) =>
              !(
                item.mime_type?.startsWith("image/") ||
                !!item.original_filename?.match(
                  /\.(png|jpg|jpeg|gif|webp|bmp|tiff|svg)$/i,
                )
              ),
          );

          const recentUsers: string[] = [];
          const seenUsers = new Set<string>();

          for (const item of items) {
            const label =
              item.created_by_name?.trim() ||
              item.created_by_email?.trim() ||
              "Unknown";

            if (label === "Unknown") continue;
            if (!seenUsers.has(label)) {
              seenUsers.add(label);
              recentUsers.push(label);
            }
            if (recentUsers.length >= 3) break;
          }

          const previewPaths = photoItems
            .slice(0, 4)
            .map((item) => item.storage_path)
            .filter(Boolean);

          for (const path of previewPaths) {
            allPreviewPaths.add(path);
          }

          nextSummary[projectId] = {
            projectId,
            photoCount: photoItems.length,
            fileCount: fileItems.length,
            latestAt: items[0]?.created_at ?? null,
            recentUsers,
            previewPaths,
            previewUrls: previewPaths.map(() => null),
            coverUrl: null,
            coverPath: previewPaths[0] ?? null,
          };
        }
      }

      // Still add empty rows for projects with no media at all
      for (const project of sortedProjects) {
        if (!nextSummary[project.id]) {
          nextSummary[project.id] = {
            projectId: project.id,
            photoCount: 0,
            fileCount: 0,
            latestAt: null,
            recentUsers: [],
            previewPaths: [],
            previewUrls: [],
            coverUrl: null,
            coverPath: null,
          };
        }
      }

      // OK: include cover_path also in signing
      const allPathsToSign = new Set<string>();

      for (const projectId of Object.keys(nextSummary)) {
        const summary = nextSummary[projectId];

        for (const path of summary.previewPaths) {
          allPathsToSign.add(path);
        }

        if (summary.coverPath) {
          allPathsToSign.add(summary.coverPath);
        }
      }

      const signedMap = await createSignedUrls(Array.from(allPathsToSign));

      for (const projectId of Object.keys(nextSummary)) {
        const summary = nextSummary[projectId];

        const previewUrls = summary.previewPaths.map(
          (path) => signedMap.get(path) ?? null,
        );

        nextSummary[projectId] = {
          ...summary,
          previewUrls,
          coverUrl: summary.coverPath
            ? (signedMap.get(summary.coverPath) ?? previewUrls[0] ?? null)
            : (previewUrls[0] ?? null),
        };
      }

      setSummaryByProject(nextSummary);
    } catch (err) {
      console.error("[CompanyCamPage] Failed to load summary rows", err);
    } finally {
      setLoadingSummary(false);
    }
  }, [sortedProjects]);

  useEffect(() => {
    void refreshSummaries();
  }, [refreshSummaries]);

  return (
    <div className="flex flex-col bg-slate-100 h-full overflow-hidden">
      <div className="flex-1 flex flex-col px-3 pt-3 pb-3 overflow-hidden">
        <PageToolbar
          title="CompanyCam Media"
          subtitle="Tap or click a project row to open all project photos and files."
          actions={
            <button
              type="button"
              onClick={() => void refreshSummaries()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
            >
              Refresh
            </button>
          }
        />

        {loading && <div className="p-4 text-sm">Loading...</div>}

        {errorMsg && (
          <div className="p-4 mb-2 rounded-md border bg-red-50 text-red-700 text-sm">
            {errorMsg}
          </div>
        )}

        {!loading && (
          <section className="flex-1 overflow-y-auto pr-1">
            <div className="flex flex-col gap-4">
              {sortedProjects.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  summary={summaryByProject[project.id]}
                  onOpen={() => setSelectedProject(project)}
                />
              ))}

              {sortedProjects.length === 0 && (
                <div className="text-sm text-slate-600 p-3">
                  No projects found.
                </div>
              )}

              {!loading && loadingSummary && (
                <div className="text-xs text-slate-500 px-1">
                  Refreshing previews...
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {selectedProject ? (
        <ProjectModal
          project={selectedProject}
          actorEmail={actorEmail}
          actorId={actorId}
          onClose={() => setSelectedProject(null)}
          onMediaChanged={() => void refreshSummaries()}
        />
      ) : null}
    </div>
  );
}
