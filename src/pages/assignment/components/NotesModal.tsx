import React from "react";
import type { NotesModalState } from "../../assignment/types";

export function NotesModal(props: {
  state: NotesModalState;
  setState: React.Dispatch<React.SetStateAction<NotesModalState>>;
  onSave: () => void;
}) {
  const { state, setState, onSave } = props;
  if (!state.open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40"
      onMouseDown={() => {
        if (!state.saving) setState({ open: false });
      }}
    >
      <div className="flex h-full w-full items-end sm:items-center justify-center p-3">
        <div
          className={[
            "w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onMouseDown={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3 flex items-start justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                Project Notes
              </div>
              <div className="text-[12px] text-slate-600 mt-0.5">
                <span className="font-semibold">{state.employeeName}</span> -{" "}
                <span className="font-semibold">{state.projectName}</span>
              </div>
            </div>
            <button
              className="text-slate-500 hover:text-slate-700 px-2"
              onClick={() => {
                if (!state.saving) setState({ open: false });
              }}
              aria-label="Close"
              type="button"
            >
              x
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-2">
              <div className="text-[12px] text-slate-600">
                Add project-specific notes for this employee. If left blank, the
                notes section will not show under the role.
              </div>

              <textarea
                value={state.draftNote}
                onChange={(e) =>
                  setState((prev) =>
                    prev.open
                      ? { ...prev, draftNote: e.target.value, error: null }
                      : prev,
                  )
                }
                rows={6}
                placeholder="Enter notes..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200 resize-y"
              />

              {state.error && (
                <div className="text-[12px] text-red-600">{state.error}</div>
              )}

              <div className="h-2" />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50"
              onClick={() => setState({ open: false })}
              disabled={state.saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-md bg-[#0a2a5e] text-white px-3 py-1.5 text-sm hover:opacity-90 disabled:opacity-60"
              onClick={onSave}
              disabled={state.saving}
            >
              {state.saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
