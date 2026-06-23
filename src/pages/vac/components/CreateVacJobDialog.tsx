import { useEffect, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ProjectLite } from "../../shared/projectTypes";
import {
  buildVacJobSaveFields,
  buildVacJobSavedPayload,
} from "../utils/vacJobWorkflowUtils";

export type VacJobEditPayload = {
  id: string;
  project_id: string | null;
  job_date: string | null;
  division: string | null;
  location: string | null;
  description: string | null;
  status: string | null;
  project_name_snapshot?: string | null;
};

type CreateVacJobDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefillDate?: string | null;
  editingJob?: VacJobEditPayload | null;
  onSaved?: (mode: "create" | "edit", job: VacJobEditPayload) => void;
};

type ProjectOption = Pick<ProjectLite, "id" | "name">;

export function CreateVacJobDialog({
  open,
  onOpenChange,
  prefillDate,
  editingJob,
  onSaved,
}: CreateVacJobDialogProps) {
  const isEdit = !!editingJob;

  const [jobDate, setJobDate] = useState<string>("");
  const [division, setDivision] = useState<string>("Vacuum");
  const [location, setLocation] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState<string>("");

  const [status, setStatus] = useState<string>("scheduled");

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setJobDate("");
    setDivision("Vacuum");
    setLocation("");
    setDescription("");
    setProjectId("");
    setStatus("scheduled");
    setError(null);
  }

  useEffect(() => {
    if (!open) {
      resetForm();
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);

    if (isEdit && editingJob) {
      setJobDate(editingJob.job_date ?? prefillDate ?? todayIso);
      setDivision(editingJob.division ?? "Vacuum");
      setLocation(editingJob.location ?? "");
      setDescription(editingJob.description ?? "");
      setProjectId(editingJob.project_id ?? "");
      setStatus(editingJob.status ?? "scheduled");
    } else {
      setJobDate(prefillDate ?? todayIso);
      setDivision("Vacuum");
      setLocation("");
      setDescription("");
      setProjectId("");
      setStatus("scheduled");
    }

    const loadProjects = async () => {
      try {
        setLoadingProjects(true);
        setError(null);

        const { data, error: projErr } = await supabase!
          .from("projects")
          .select("id, name")
          .order("name");

        if (projErr) throw projErr;

        const opts: ProjectOption[] = (data ?? []).map((p: any) => ({
          id: p.id as string,
          name: (p.name as string) ?? "(Unnamed project)",
        }));

        setProjects(opts);

        if (!isEdit && !projectId && opts.length > 0) {
          setProjectId(opts[0].id);
        }

        if (isEdit && editingJob) {
          if (editingJob.project_id) {
            setProjectId(editingJob.project_id);
          } else if (!projectId && opts.length > 0) {
            setProjectId(opts[0].id);
          }
        }
      } catch (e: any) {
        console.error("[vac] load projects error", e);
        setError(
          e?.message ??
            "Failed to load projects. You can try closing and reopening this dialog.",
        );
      } finally {
        setLoadingProjects(false);
      }
    };

    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingJob, prefillDate]);

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleSave = async () => {
    if (!projectId) {
      setError("Please select a project for this vacuum job.");
      return;
    }

    if (!jobDate) {
      setError("Please choose a job date.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const selectedProject = projects.find((p) => p.id === projectId);
      const projectNameSnapshot = selectedProject?.name ?? null;

      const baseFields = buildVacJobSaveFields({
        projectId,
        jobDate,
        division,
        location,
        description,
        status,
        projectNameSnapshot,
      });

      if (isEdit && editingJob) {
        const { error: updateErr } = await supabase!
          .from("vac_jobs")
          .update(baseFields)
          .eq("id", editingJob.id);

        if (updateErr) throw updateErr;

        onSaved?.("edit", buildVacJobSavedPayload(editingJob.id, baseFields));
      } else {
        const { data, error: insertErr } = await supabase!
          .from("vac_jobs")
          .insert(baseFields)
          .select("id")
          .single();

        if (insertErr) throw insertErr;

        onSaved?.("create", buildVacJobSavedPayload(data.id as string, baseFields));
      }

      onOpenChange(false);
      resetForm();
    } catch (e: any) {
      console.error("[vac] save job error", e);
      setError(
        e?.message ??
          `Failed to ${isEdit ? "update" : "create"} vacuum job. Please try again.`,
      );
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-black/40">
      <div className="absolute inset-0" onClick={handleClose} />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative w-full max-w-md rounded-lg bg-white shadow-lg",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                {isEdit ? "Edit vacuum job" : "Create vacuum job"}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="text-slate-500 hover:text-slate-700 text-sm"
              >
                x
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Project <span className="text-red-500">*</span>
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200"
                  disabled={loadingProjects || saving}
                >
                  {projects.length === 0 && (
                    <option value="">
                      {loadingProjects
                        ? "Loading projects..."
                        : "No projects available"}
                    </option>
                  )}
                  {projects.length > 0 && (
                    <>
                      <option value="">Select a project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Job date
                </label>
                <input
                  type="date"
                  value={jobDate}
                  onChange={(e) => setJobDate(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200"
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Division
                </label>
                <input
                  type="text"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200"
                  placeholder="e.g. Vacuum"
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200"
                  placeholder="Job location / address"
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200 min-h-[80px]"
                  placeholder="e.g. Vacuum mainline on Tract 1234"
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="border rounded-md px-2 py-1.5 text-sm outline-none focus:ring focus:ring-blue-200"
                  disabled={saving}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {error && (
                <div className="text-xs text-red-600 pt-1">{error}</div>
              )}
              <div className="h-2" />
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 text-xs font-medium rounded-md border bg-white hover:bg-gray-50"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#0a2a5e] text-white hover:opacity-90 disabled:opacity-60"
                disabled={saving || loadingProjects}
              >
                {saving
                  ? isEdit
                    ? "Saving..."
                    : "Creating..."
                  : isEdit
                    ? "Save changes"
                    : "Create job"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreateVacJobDialog;
