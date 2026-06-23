// src/pages/gantt/AddGanttOnlyProjectModal.tsx
import { useEffect, useMemo, useState } from "react";
import type { GanttProjectState } from "./types";
import { projectStateLabel } from "./types";

const STATES: GanttProjectState[] = ["", "Win", "Contract", "NTP"];

function optionTextForState(s: GanttProjectState) {
  if (s === "") return "\u00A0";
  return projectStateLabel(s) || s;
}

export function AddGanttOnlyProjectModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    state: GanttProjectState;
    description?: string | null;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [state, setState] = useState<GanttProjectState>("");
  const [saving, setSaving] = useState(false);

  const nameError = useMemo(() => {
    if (!name.trim()) return "Project name is required.";
    return "";
  }, [name]);

  useEffect(() => {
    if (!open) return;
    setName("");
    setState("");
    setSaving(false);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => (saving ? null : onClose())}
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
              Add Project (Gantt only)
            </div>
            <div className="text-xs text-slate-600 mt-1">
              This project will appear only on the Project Gantt page.
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Project name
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
                  Project status
                </label>
                <select
                  value={state}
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

                <div className="text-[11px] text-slate-500 mt-1">
                  Choose the blank option to clear the status.
                </div>
              </div>

              {nameError && (
                <div className="text-xs text-red-600">{nameError}</div>
              )}
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] flex items-center justify-end gap-2">
            <button
              className="rounded-md border bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              disabled={saving || !!nameError}
              onClick={async () => {
                if (saving) return;
                setSaving(true);
                try {
                  await onCreate({
                    name: name.trim(),
                    state,
                    description: null,
                  });
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? "Creating..." : "Create"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
