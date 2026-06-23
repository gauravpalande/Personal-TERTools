import { useEffect, useState } from "react";
import { supabase } from "../../../supabaseClient";

export type ProjectEditable = {
  id: string;
  name: string;
  description: string | null;
  start_date?: string | null;
  start_time?: string | null;
  location_address?: string | null;
};

type EditProjectModalProps = {
  open: boolean;
  project: ProjectEditable | null;
  onClose: () => void;
  onUpdated: (project: ProjectEditable) => void;
  onDeleted?: (id: string) => void;
};

export function EditProjectModal({
  open,
  project,
  onClose,
  onUpdated,
  onDeleted,
}: EditProjectModalProps) {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [location, setLocation] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!open || !project) return;
      try {
        setLoading(true);
        setErr(null);
        setConfirmDelete(false);
        setDeleting(false);

        const { data, error } = await supabase!
          .from("projects")
          .select("*")
          .eq("id", project.id)
          .limit(1);

        if (error) throw error;
        if (cancelled) return;

        const row = Array.isArray(data) ? data[0] : data;

        setName(row?.name ?? project.name ?? "");
        setDesc(row?.description ?? project.description ?? "");
        setStartDate((row?.start_date ?? project.start_date ?? "") as string);
        setStartTime((row?.start_time ?? project.start_time ?? "") as string);
        setLocation(
          (row?.location_address ?? project.location_address ?? "") as string,
        );
      } catch (e: any) {
        if (!cancelled) setErr(e?.message ?? "Failed to load project");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [open, project]);

  if (!open || !project) return null;

  const disableAll = loading || deleting;
  const canSubmit = name.trim().length > 0 && !disableAll;

  async function handleSave() {
    if (!project || !canSubmit) return;

    setLoading(true);
    setErr(null);

    try {
      const payload: any = {
        name: name.trim(),
        description: desc.trim() || null,
        start_date: startDate || null,
        start_time: startTime || null,
        location_address: location.trim() || null,
      };

      const { error: upErr } = await supabase!
        .from("projects")
        .update(payload)
        .eq("id", project.id);

      if (upErr) throw upErr;

      const { data: rows, error: selErr } = await supabase!
        .from("projects")
        .select("*")
        .eq("id", project.id)
        .limit(1);

      if (selErr) throw selErr;

      const row = Array.isArray(rows) ? rows[0] : rows;
      if (!row) {
        setErr(
          'Update did not apply (0 rows). Check Row-Level Security on "projects".',
        );
        return;
      }

      const updated: ProjectEditable = {
        id: project.id,
        name: row.name ?? payload.name,
        description: row.description ?? payload.description,
        start_date: (row.start_date ?? payload.start_date ?? null) as
          | string
          | null,
        start_time: (row.start_time ?? payload.start_time ?? null) as
          | string
          | null,
        location_address: (row.location_address ??
          payload.location_address ??
          null) as string | null,
      };

      onUpdated(updated);
      onClose();
    } catch (e: any) {
      setErr(e?.message ?? "Failed to update project");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!project) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setErr(null);

    try {
      const { error: delErr } = await supabase
        .from("projects")
        .delete()
        .eq("id", project.id);

      if (delErr) throw delErr;

      // OK: remove from UI immediately
      onDeleted?.(project.id);
      onClose();
    } catch (e: any) {
      setErr(e?.message ?? "Failed to delete project");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => !disableAll && onClose()}
      />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative z-10 w-full max-w-md rounded-xl border bg-white shadow-xl",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="text-lg font-semibold">Edit Project</div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3 text-sm">
              <div>
                <label className="block font-medium mb-1">
                  Project Name <span className="text-red-600">*</span>
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={name}
                  onChange={(e) => {
                    if (confirmDelete) setConfirmDelete(false);
                    setName(e.target.value);
                  }}
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200 resize-none"
                  rows={3}
                  value={desc}
                  onChange={(e) => {
                    if (confirmDelete) setConfirmDelete(false);
                    setDesc(e.target.value);
                  }}
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block font-medium mb-1">Start Date</label>
                  <input
                    type="date"
                    className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    value={startDate || ""}
                    onChange={(e) => {
                      if (confirmDelete) setConfirmDelete(false);
                      setStartDate(e.target.value);
                    }}
                  />
                </div>
                <div className="flex-1">
                  <label className="block font-medium mb-1">Start Time</label>
                  <input
                    type="time"
                    className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    value={startTime || ""}
                    onChange={(e) => {
                      if (confirmDelete) setConfirmDelete(false);
                      setStartTime(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  Location Address
                </label>
                <textarea
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200 resize-none"
                  rows={2}
                  value={location}
                  onChange={(e) => {
                    if (confirmDelete) setConfirmDelete(false);
                    setLocation(e.target.value);
                  }}
                  placeholder="e.g. 123 Main St, Irvine, CA"
                />
              </div>

              {err && (
                <div className="text-sm text-red-600 whitespace-pre-line">
                  {err}
                </div>
              )}

              <div className="h-2" />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex items-center justify-between gap-2">
              <button
                className={[
                  "px-3 py-2 rounded-md text-sm border font-semibold",
                  confirmDelete
                    ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                    : "border-red-200 text-red-700 hover:bg-red-50",
                ].join(" ")}
                onClick={handleDelete}
                disabled={disableAll}
              >
                {deleting
                  ? "Deleting..."
                  : confirmDelete
                    ? "Confirm Delete"
                    : "Delete"}
              </button>

              <div className="flex items-center justify-end gap-2">
                <button
                  className="px-3 py-2 rounded-md text-sm border hover:bg-gray-50"
                  onClick={onClose}
                  disabled={disableAll}
                >
                  Cancel
                </button>
                <button
                  className={`px-4 py-2 rounded-md text-sm text-white ${
                    canSubmit
                      ? "bg-[#0a2a5e] hover:opacity-90"
                      : "bg-gray-400 cursor-not-allowed"
                  }`}
                  onClick={handleSave}
                  disabled={!canSubmit}
                >
                  {loading ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
