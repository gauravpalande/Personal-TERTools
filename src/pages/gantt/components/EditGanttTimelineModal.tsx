import { useEffect, useMemo, useState } from "react";
import type { GanttProjectState, Timeline } from "./types";
import { projectStateLabel } from "./types";

// OK: Remove NLA option; add blank option
const STATES: GanttProjectState[] = ["", "Win", "Contract", "NTP"];

function optionTextForState(s: GanttProjectState) {
  if (s === "") return "\u00A0";
  return projectStateLabel(s) || s;
}

export function EditGanttTimelineModal({
  open,
  title,
  timeline,
  initialProjectState,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  title: string;
  timeline: Timeline;
  initialProjectState: GanttProjectState;
  onClose: () => void;
  onSave: (patch: {
    start_date: string;
    end_date: string;
    project_state: GanttProjectState;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [start, setStart] = useState(timeline.start_date);
  const [end, setEnd] = useState(timeline.end_date);
  const [projectState, setProjectState] =
    useState<GanttProjectState>(initialProjectState);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const busy = saving || deleting;

  const dateError = useMemo(() => {
    if (!start || !end) return "Start and End dates are required.";
    if (end < start) return "End date must be after Start date.";
    return "";
  }, [start, end]);

  useEffect(() => {
    if (!open) return;
    setStart(timeline.start_date);
    setEnd(timeline.end_date);
    setProjectState(initialProjectState === "NLA" ? "" : initialProjectState);
  }, [open, timeline.start_date, timeline.end_date, initialProjectState]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => (busy ? null : onClose())}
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
            <div className="text-sm font-semibold">Edit Timeline</div>
            <div className="text-xs text-slate-600 mt-1 truncate">
              {title} - {timeline.start_date} {"->"} {timeline.end_date}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Start date
                  </label>
                  <input
                    type="date"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    disabled={busy}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    End date
                  </label>
                  <input
                    type="date"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    disabled={busy}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Project status
                </label>
                <select
                  value={projectState === "NLA" ? "" : projectState}
                  onChange={(e) =>
                    setProjectState(e.target.value as GanttProjectState)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  disabled={busy}
                >
                  {STATES.map((s) => (
                    <option key={String(s)} value={s}>
                      {optionTextForState(s)}
                    </option>
                  ))}
                </select>

                <div className="text-[11px] text-slate-500 mt-1">
                  Changing this will update the color for all timelines of this
                  project.
                </div>
              </div>

              {dateError && (
                <div className="text-xs text-red-600">{dateError}</div>
              )}
              <div className="h-2" />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] flex items-center justify-between gap-2">
            <button
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              disabled={busy}
              onClick={async () => {
                if (busy) return;
                const ok = window.confirm(
                  "Delete this timeline? This cannot be undone.",
                );
                if (!ok) return;

                setDeleting(true);
                try {
                  await onDelete();
                } finally {
                  setDeleting(false);
                }
              }}
              title="Delete this timeline"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>

            <div className="flex items-center justify-end gap-2">
              <button
                className="rounded-md border bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </button>

              <button
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={busy || !!dateError}
                onClick={async () => {
                  if (busy) return;
                  setSaving(true);
                  try {
                    await onSave({
                      start_date: start,
                      end_date: end,
                      project_state: projectState === "NLA" ? "" : projectState,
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
