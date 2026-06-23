import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createEquipmentReport,
  loadReportEquipment,
  loadReportProjects,
} from "./reportApi";
import ReportComments from "./ReportComments";
import type { ReportComment, ReportEquipment, ReportProject } from "./types";

type SubmitReportPageProps = {
  embedded?: boolean;
  onSubmitted?: () => void;
  onCancel?: () => void;
};

const severityLabels: Record<number, string> = {
  1: "1 - Not important",
  2: "2 - Low",
  3: "3 - Moderate",
  4: "4 - High",
  5: "5 - Critical",
};

function makeDraftComment(text: string): ReportComment {
  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    comment_text: text,
    created_by_email: "Draft",
    created_at: new Date().toISOString(),
  };
}

export default function SubmitReportPage({
  embedded = false,
  onSubmitted,
  onCancel,
}: SubmitReportPageProps) {
  const nav = useNavigate();
  const [projects, setProjects] = useState<ReportProject[]>([]);
  const [equipment, setEquipment] = useState<ReportEquipment[]>([]);
  const [projectId, setProjectId] = useState("");
  const [equipmentId, setEquipmentId] = useState("");
  const [severity, setSeverity] = useState(3);
  const [description, setDescription] = useState("");
  const [comments, setComments] = useState<ReportComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const projectRows = await loadReportProjects();
        if (cancelled) return;
        setProjects(projectRows);
        setProjectId(projectRows[0]?.id ?? "");
        try {
          const equipmentRows = await loadReportEquipment();
          if (!cancelled) setEquipment(equipmentRows);
        } catch (equipmentError: any) {
          if (!cancelled) {
            setEquipment([]);
            setError(
              equipmentError?.message ??
                "Projects loaded, but assigned equipment could not be loaded.",
            );
          }
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? "Failed to load report form.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === projectId) ?? null,
    [projectId, projects],
  );

  const assignedEquipment = useMemo(
    () => equipment.filter((item) => item.project_id === projectId),
    [equipment, projectId],
  );

  const selectedEquipment = useMemo(
    () => assignedEquipment.find((item) => item.id === equipmentId) ?? null,
    [assignedEquipment, equipmentId],
  );

  useEffect(() => {
    setEquipmentId("");
  }, [projectId]);

  async function handleSubmit() {
    if (!selectedProject) {
      setError("Please select a project.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createEquipmentReport({
        project: selectedProject,
        equipment: selectedEquipment,
        severity,
        issueDescription: description,
        comments: comments.map((comment) => comment.comment_text),
      });
      if (onSubmitted) onSubmitted();
      else nav("/reporting");
    } catch (e: any) {
      setError(e?.message ?? "Failed to submit report.");
    } finally {
      setSaving(false);
    }
  }

  const content = (
    <div className={embedded ? "" : "h-full w-full overflow-y-auto bg-slate-50 p-4 md:p-6"}>
      <div className={embedded ? "" : "mx-auto max-w-5xl"}>
        {!embedded && (
          <div className="mb-5">
          <h1 className="text-2xl font-semibold text-slate-900">Submit Report</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create an equipment issue report tied to a project.
          </p>
          </div>
        )}

        <div className={embedded ? "" : "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5"}>
          {loading ? (
            <div className="text-sm text-slate-500">Loading report form...</div>
          ) : (
            <div className="grid gap-5">
              {error && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {error}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid min-w-0 gap-1">
                  <span className="text-sm font-medium text-slate-700">Project</span>
                  <select
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                  >
                    {projects.length === 0 && (
                      <option value="">No active projects found</option>
                    )}
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid min-w-0 gap-1">
                  <span className="text-sm font-medium text-slate-700">
                    Assigned Equipment
                  </span>
                  <select
                    value={equipmentId}
                    onChange={(event) => setEquipmentId(event.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                  >
                    <option value="">No equipment selected</option>
                    {assignedEquipment.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {selectedProject && assignedEquipment.length === 0 && (
                    <span className="text-xs text-slate-500">
                      No equipment is currently assigned to this project.
                    </span>
                  )}
                </label>
              </div>

              <section>
                <div className="mb-2 text-sm font-medium text-slate-700">Severity</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSeverity(value)}
                      className={`rounded-xl border px-3 py-3 text-left text-sm transition ${
                        severity === value
                          ? "border-[#0a2a5e] bg-[#0a2a5e] text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {severityLabels[value]}
                    </button>
                  ))}
                </div>
              </section>

              <label className="grid gap-1">
                <span className="text-sm font-medium text-slate-700">
                  Issue Description
                </span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={5}
                  className="rounded-2xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-500"
                  placeholder="Describe the issue..."
                />
              </label>

              <ReportComments
                comments={comments}
                onAddComment={(comment) => {
                  setComments((prev) => [...prev, makeDraftComment(comment)]);
                }}
                disabled={saving}
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (onCancel) onCancel();
                    else nav("/reporting");
                  }}
                  disabled={saving}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={saving || !projectId || !description.trim()}
                  className="rounded-xl bg-[#0a2a5e] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Submitting..." : "Submit"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return content;
}
