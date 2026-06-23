import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  archiveOldEquipmentReports,
  archiveEquipmentReport,
  createReportComment,
  deleteEquipmentReport,
  loadArchivedEquipmentReports,
  loadMyEquipmentReports,
  loadOpenEquipmentReports,
  loadPendingEquipmentReports,
  loadReportComments,
  markEquipmentReportDone,
  reviewEquipmentReport,
} from "./reportApi";
import ReportComments from "./ReportComments";
import SubmitReportPage from "./SubmitReportPage";
import { usePmAccess } from "../pm/hooks/usePmAccess";
import type { EquipmentReport, ReportComment } from "./types";

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function severityClass(severity: number) {
  if (severity >= 5) return "bg-red-100 text-red-800 border-red-200";
  if (severity === 4) return "bg-orange-100 text-orange-800 border-orange-200";
  if (severity === 3) return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function statusMeta(report: EquipmentReport) {
  if (report.is_archived) {
    return { label: `Archived - ${report.status}`, className: "border-slate-300 bg-slate-100 text-slate-700" };
  }
  const { status } = report;
  if (status === "pending") {
    return { label: "Pending Review", className: "border-amber-200 bg-amber-50 text-amber-800" };
  }
  if (status === "approved") {
    return { label: "Approved", className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
  }
  if (status === "denied") {
    return { label: "Denied", className: "border-red-200 bg-red-50 text-red-800" };
  }
  return { label: "Done", className: "border-slate-200 bg-slate-100 text-slate-700" };
}

function prioritizeTargetReport(rows: EquipmentReport[], targetId: string) {
  if (!targetId) return rows;
  const target = rows.find((report) => report.id === targetId);
  if (!target) return rows;
  return [target, ...rows.filter((report) => report.id !== targetId)];
}

function filterReportsBySearch(rows: EquipmentReport[], search: string) {
  const tokens = search
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return rows;

  return rows.filter((report) => {
    const haystack = [
      report.project_name,
      report.equipment_label,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export default function ReportTrackingPage() {
  const pm = usePmAccess();
  const [searchParams] = useSearchParams();
  const targetReviewId = searchParams.get("review") ?? "";
  const [reports, setReports] = useState<EquipmentReport[]>([]);
  const [pendingReports, setPendingReports] = useState<EquipmentReport[]>([]);
  const [myReports, setMyReports] = useState<EquipmentReport[]>([]);
  const [archivedReports, setArchivedReports] = useState<EquipmentReport[]>([]);
  const [commentsByReport, setCommentsByReport] = useState<Record<string, ReportComment[]>>({});
  const [submitOpen, setSubmitOpen] = useState(false);
  const [reportSearch, setReportSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [openMenuReportId, setOpenMenuReportId] = useState<string | null>(null);
  const [archivedExpanded, setArchivedExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      await archiveOldEquipmentReports();
      const [rows, pendingRows, myRows, archivedRows] = await Promise.all([
        loadOpenEquipmentReports(),
        pm.isAdmin ? loadPendingEquipmentReports() : Promise.resolve([]),
        loadMyEquipmentReports(),
        pm.isAdmin ? loadArchivedEquipmentReports() : Promise.resolve([]),
      ]);
      const myIds = new Set(myRows.map((report) => report.id));
      const visibleRows = pm.isAdmin
        ? rows
        : rows.filter((report) => !myIds.has(report.id));
      setReports(prioritizeTargetReport(visibleRows, targetReviewId));
      setPendingReports(prioritizeTargetReport(pendingRows, targetReviewId));
      setMyReports(prioritizeTargetReport(myRows, targetReviewId));
      setArchivedReports(prioritizeTargetReport(archivedRows, targetReviewId));
      const allRows = [...pendingRows, ...visibleRows, ...myRows, ...archivedRows];
      const entries = await Promise.all(
        allRows.map(async (report) => [report.id, await loadReportComments(report.id)] as const),
      );
      setCommentsByReport(Object.fromEntries(entries));
    } catch (e: any) {
      setError(e?.message ?? "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (pm.loading) return;
    void load();
  }, [pm.loading, pm.isAdmin, targetReviewId]);

  useEffect(() => {
    if (loading || !targetReviewId) return;
    window.requestAnimationFrame(() => {
      document
        .getElementById(`report-${targetReviewId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [loading, targetReviewId, pendingReports.length, reports.length, myReports.length, archivedReports.length]);

  async function handleDone(reportId: string) {
    const ok = window.confirm("Mark this report done and clear it from tracking?");
    if (!ok) return;

    setBusyReportId(reportId);
    try {
      await markEquipmentReportDone(reportId);
      setReports((prev) => prev.filter((report) => report.id !== reportId));
      setMyReports((prev) =>
        prev.map((report) =>
          report.id === reportId
            ? { ...report, status: "done", done_at: new Date().toISOString() }
            : report,
        ),
      );
    } catch (e: any) {
      alert(e?.message ?? "Failed to mark report done.");
    } finally {
      setBusyReportId(null);
    }
  }

  async function handleAddComment(reportId: string, text: string) {
    const created = await createReportComment(reportId, text);
    setCommentsByReport((prev) => ({
      ...prev,
      [reportId]: [...(prev[reportId] ?? []), created],
    }));
  }

  function removeReportFromLists(reportId: string) {
    setReports((prev) => prev.filter((report) => report.id !== reportId));
    setPendingReports((prev) => prev.filter((report) => report.id !== reportId));
    setMyReports((prev) => prev.filter((report) => report.id !== reportId));
    setArchivedReports((prev) => prev.filter((report) => report.id !== reportId));
  }

  async function handleArchiveReport(report: EquipmentReport) {
    const ok = window.confirm("Archive this report?");
    if (!ok) return;

    setBusyReportId(report.id);
    setOpenMenuReportId(null);
    try {
      const archived = await archiveEquipmentReport(report.id);
      removeReportFromLists(report.id);
      if (pm.isAdmin) {
        setArchivedReports((prev) => [archived, ...prev]);
      }
    } catch (e: any) {
      alert(e?.message ?? "Failed to archive report.");
    } finally {
      setBusyReportId(null);
    }
  }

  async function handleDeleteReport(report: EquipmentReport) {
    const ok = window.confirm(
      "Delete this report?\n\nThis permanently removes the report and its comments.",
    );
    if (!ok) return;

    setBusyReportId(report.id);
    setOpenMenuReportId(null);
    try {
      await deleteEquipmentReport(report.id);
      removeReportFromLists(report.id);
      setCommentsByReport((prev) => {
        const next = { ...prev };
        delete next[report.id];
        return next;
      });
    } catch (e: any) {
      alert(e?.message ?? "Failed to delete report.");
    } finally {
      setBusyReportId(null);
    }
  }

  async function handleReview(reportId: string, decision: "approved" | "denied") {
    const label = decision === "approved" ? "approve" : "deny";
    const ok = window.confirm(`Are you sure you want to ${label} this report?`);
    if (!ok) return;

    setBusyReportId(reportId);
    try {
      await reviewEquipmentReport(reportId, decision);
      setPendingReports((prev) => {
        const reviewed = prev.find((report) => report.id === reportId) ?? null;
        const nextPending = prev.filter((report) => report.id !== reportId);
        if (decision === "approved" && reviewed) {
          setReports((current) => [{ ...reviewed, status: "approved" }, ...current]);
        }
        setMyReports((current) =>
          current.map((report) =>
            report.id === reportId ? { ...report, status: decision } : report,
          ),
        );
        return nextPending;
      });
    } catch (e: any) {
      alert(e?.message ?? `Failed to ${label} report.`);
    } finally {
      setBusyReportId(null);
    }
  }

  function renderReportCard(
    report: EquipmentReport,
    actions: "review" | "done" | "none",
  ) {
    const status = statusMeta(report);
    const menuOpen = openMenuReportId === report.id;
    return (
      <article
        key={report.id}
        id={`report-${report.id}`}
        className={`rounded-2xl border bg-white p-4 shadow-sm md:p-5 ${
          report.id === targetReviewId
            ? "border-[#0a2a5e] ring-2 ring-[#0a2a5e]/20"
            : "border-slate-200"
        }`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${status.className}`}
          >
            {status.label}
          </span>
          <div className="relative">
            <button
              type="button"
              aria-label="Report actions"
              aria-expanded={menuOpen}
              onClick={() =>
                setOpenMenuReportId((current) =>
                  current === report.id ? null : report.id,
                )
              }
              disabled={busyReportId === report.id}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-xl font-semibold leading-none text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              ...
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-10 z-20 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => void handleArchiveReport(report)}
                  disabled={busyReportId === report.id || !!report.is_archived}
                  className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  {report.is_archived ? "Archived" : "Archive"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteReport(report)}
                  disabled={busyReportId === report.id}
                  className="block w-full px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-red-300"
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-lg font-semibold text-slate-900">
              {report.project_name}
            </div>
            <div className="mt-1 text-sm text-slate-600">
              {report.equipment_label || "No equipment selected"}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Submitted by {report.submitted_by_email || "Unknown"} on{" "}
              {formatDateTime(report.submitted_at)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${severityClass(report.severity)}`}
            >
              Severity {report.severity}
            </span>
            {actions === "review" ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleReview(report.id, "denied")}
                  disabled={busyReportId === report.id}
                  className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Deny
                </button>
                <button
                  type="button"
                  onClick={() => void handleReview(report.id, "approved")}
                  disabled={busyReportId === report.id}
                  className="rounded-xl bg-[#0a2a5e] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Approve
                </button>
              </>
            ) : actions === "done" && report.status === "approved" ? (
              <button
                type="button"
                onClick={() => void handleDone(report.id)}
                disabled={busyReportId === report.id}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busyReportId === report.id ? "Clearing..." : "Done"}
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800">
          <div className="mb-1 font-medium text-slate-700">
            Issue Description
          </div>
          <div className="whitespace-pre-wrap">
            {report.issue_description}
          </div>
        </div>

        <div className="mt-4">
          <ReportComments
            comments={commentsByReport[report.id] ?? []}
            onAddComment={(comment) => handleAddComment(report.id, comment)}
            disabled={busyReportId === report.id}
          />
        </div>
      </article>
    );
  }

  const loadingReports = loading || pm.loading;
  const cleanReportSearch = reportSearch.trim();
  const filteringReports = cleanReportSearch.length > 0;
  const filteredPendingReports = useMemo(
    () => filterReportsBySearch(pendingReports, cleanReportSearch),
    [pendingReports, cleanReportSearch],
  );
  const filteredMyReports = useMemo(
    () => filterReportsBySearch(myReports, cleanReportSearch),
    [myReports, cleanReportSearch],
  );
  const filteredReports = useMemo(
    () => filterReportsBySearch(reports, cleanReportSearch),
    [reports, cleanReportSearch],
  );
  const filteredArchivedReports = useMemo(
    () => filterReportsBySearch(archivedReports, cleanReportSearch),
    [archivedReports, cleanReportSearch],
  );
  const noSearchMatchesText = "No reports match that search.";

  return (
    <div className="h-full w-full overflow-y-auto bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Reporting
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Submit, review, and track equipment issue reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="rounded-xl bg-[#0a2a5e] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="mb-5">
          <label
            htmlFor="report-search"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Search Reports
          </label>
          <input
            id="report-search"
            type="search"
            value={reportSearch}
            onChange={(event) => setReportSearch(event.target.value)}
            placeholder="Search by project or equipment..."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 outline-none focus:border-[#0a2a5e] focus:ring-2 focus:ring-[#0a2a5e]/20"
          />
        </div>

        {submitOpen && (
          <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-900/45 p-3 pt-[calc(env(safe-area-inset-top)+72px)] md:p-6 md:pt-20">
            <div className="w-full max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl md:p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Submit Report
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Create an equipment issue report tied to a project.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmitOpen(false)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
              <SubmitReportPage
                embedded
                onCancel={() => setSubmitOpen(false)}
                onSubmitted={() => {
                  setSubmitOpen(false);
                  void load();
                }}
              />
            </div>
          </div>
        )}

        {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

        {pm.isAdmin && !loadingReports && (
          <section className="mb-5">
            <div className="mb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Admin Review
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Review submitted reports before they appear in tracking.
              </p>
            </div>
            {filteredPendingReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                {filteringReports && pendingReports.length > 0
                  ? noSearchMatchesText
                  : "No reports waiting for review."}
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredPendingReports.map((report) => renderReportCard(report, "review"))}
              </div>
            )}
          </section>
        )}

        {!loadingReports && (
          <section className="mb-5">
            <div className="mb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                My Submitted Reports
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Track review progress and updates on reports you submitted.
              </p>
            </div>
            {filteredMyReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                {filteringReports && myReports.length > 0
                  ? noSearchMatchesText
                  : "You have not submitted any reports."}
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredMyReports.map((report) =>
                  renderReportCard(report, report.status === "approved" ? "done" : "none"),
                )}
              </div>
            )}
          </section>
        )}

        {loadingReports ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
            Loading reports...
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
            {filteringReports && reports.length > 0
              ? noSearchMatchesText
              : "No open reports."}
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredReports.map((report) => renderReportCard(report, "done"))}
          </div>
        )}

        {pm.isAdmin && !loadingReports && (
          <section className="mt-5">
            <button
              type="button"
              onClick={() => setArchivedExpanded((value) => !value)}
              aria-expanded={archivedExpanded}
              className="mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:bg-slate-50 md:p-5"
            >
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Archived Reports
                  <span className="ml-2 text-sm font-medium text-slate-500">
                    ({filteredArchivedReports.length}
                    {filteringReports ? ` of ${archivedReports.length}` : ""})
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Denied and done reports older than one week from submission.
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-lg font-semibold text-slate-600">
                {archivedExpanded ? "-" : "+"}
              </span>
            </button>
            {archivedExpanded && (
              filteredArchivedReports.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                  {filteringReports && archivedReports.length > 0
                    ? noSearchMatchesText
                    : "No archived reports."}
                </div>
              ) : (
                <div className="grid gap-4">
                  {filteredArchivedReports.map((report) =>
                    renderReportCard(report, "none"),
                  )}
                </div>
              )
            )}
          </section>
        )}
      </div>
    </div>
  );
}
