import { useEffect, useMemo, useState } from "react";
import type { GanttProject, GanttProjectState } from "./types";
import { projectStateLabel } from "./types";

// OK: Remove NLA option; add blank option (selectable)
const STATES: GanttProjectState[] = ["", "Win", "Contract", "NTP"];

function optionTextForState(s: GanttProjectState) {
  // Keep blank text selectable: show a non-breaking space so it renders as an "empty row"
  if (s === "") return "\u00A0";
  return projectStateLabel(s) || s;
}

export function EditGanttProjectModal({
  open,
  project,
  initialName,
  initialState,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  project: GanttProject;
  initialName: string;
  initialState: GanttProjectState;
  onClose: () => void;
  onSave: (patch: { name: string; state: GanttProjectState }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [state, setState] = useState<GanttProjectState>(initialState);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const nameError = useMemo(() => {
    if (!name.trim()) return "Project name is required.";
    return "";
  }, [name]);

  useEffect(() => {
    if (!open) return;
    setName(initialName);

    // OK: If old data had NLA, treat it as blank in the UI
    setState(initialState === "NLA" ? "" : initialState);
  }, [open, initialName, initialState]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => (saving || deleting ? null : onClose())}
      />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative w-[92vw] max-w-[520px] rounded-xl bg-white shadow-xl border",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="text-sm font-semibold">
              Edit Project{" "}
              {project.source === "gantt_only"
                ? "(Gantt only)"
                : "(Gantt override)"}
            </div>
            <div className="text-xs text-slate-600 mt-1 truncate">
              Project ID: {project.id}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Project name (Gantt only)
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  placeholder="Project name..."
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Project status (Gantt only)
                </label>
                <select
                  value={state === "NLA" ? "" : state}
                  onChange={(e) =>
                    setState(e.target.value as GanttProjectState)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                >
                  {STATES.map((s) => (
                    <option key={String(s)} value={s}>
                      {optionTextForState(s)}
                    </option>
                  ))}
                </select>

                {/* Optional: helper text to explain blank */}
                <div className="text-[11px] text-slate-500 mt-1">
                  Choose the blank option to clear the status.
                </div>
              </div>

              {nameError && (
                <div className="text-xs text-red-600">{nameError}</div>
              )}
              <div className="h-2" />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] flex items-center justify-between gap-2">
            <button
              className="rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              disabled={saving || deleting}
              onClick={async () => {
                if (deleting) return;
                const ok = confirm(
                  "Delete from Gantt page?\n\nThis will hide this project in Gantt and remove its timelines, but it will NOT delete it from Assignment projects.",
                );
                if (!ok) return;

                setDeleting(true);
                try {
                  await onDelete();
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>

            <div className="flex items-center gap-2">
              <button
                className="rounded-md border bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                disabled={saving || deleting}
                onClick={onClose}
              >
                Cancel
              </button>

              <button
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={saving || deleting || !!nameError}
                onClick={async () => {
                  if (saving) return;
                  setSaving(true);
                  try {
                    // OK: Persist blank as "" (not NLA)
                    await onSave({
                      name: name.trim(),
                      state: state === "NLA" ? "" : state,
                    });
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
