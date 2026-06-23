// components/CreatePavingJobModal.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ProjectLite } from "../../shared/projectTypes";

export type ForemanOption = {
  id: string;
  name: string;
};

type  CreatePavingJobModalProps = {
  open: boolean;
  projects: ProjectLite[];
  projectId: string;
  date: string | null;
  foreman: string;
  error: string | null;
  saving: boolean;
  newProjectOptionValue: string;
  onClose: () => void;
  onProjectSelect: (value: string) => void;
  onDateChange: (value: string | null) => void;
  onForemanChange: (value: string) => void;
  onSave: () => void;
  isEdit: boolean;
  colorHex: string;
  onColorChange: (value: string) => void;
  foremanOptions: ForemanOption[];

  // paving job project notes
  projectNotes: string;
  onProjectNotesChange: (value: string) => void;
};

function uniqueNamesPreserveOrderCaseInsensitive(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const trimmed = (raw ?? "").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

/**
 * OK: Auto-growing textarea: expands with content, no vertical scrollbar.
 */
function AutoGrowTextarea(props: {
  value: string;
  placeholder?: string;
  className?: string;
  minRows?: number;
  onChange: (v: string) => void;
}) {
  const { value, placeholder, className, minRows = 3, onChange } = props;
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    resize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      placeholder={placeholder}
      className={className}
      style={{ overflow: "hidden" }}
      onChange={(e) => {
        onChange(e.target.value);
        requestAnimationFrame(resize);
      }}
    />
  );
}

function clampHex6(v: string): string {
  const raw = (v ?? "").trim();
  if (!raw) return "#0a2a5e";
  const value = raw.startsWith("#") ? raw : `#${raw}`;
  return /^#[0-9a-f]{6}$/i.test(value) ? value : "#0a2a5e";
}

const projectNameCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function notesSummary(notes: string): string {
  const t = (notes ?? "").trim().replace(/\s+/g, " ");
  if (!t) return "Tap to add notes...";
  if (t.length <= 80) return t;
  return `${t.slice(0, 80)}...`;
}

export function CreatePavingJobModal({
  open,
  projects,
  projectId,
  date,
  foreman,
  error,
  saving,
  newProjectOptionValue,
  onClose,
  onProjectSelect,
  onDateChange,
  onForemanChange,
  onSave,
  isEdit,
  colorHex,
  onColorChange,
  foremanOptions,
  projectNotes,
  onProjectNotesChange,
}: CreatePavingJobModalProps) {
  const [showForemanDropdown, setShowForemanDropdown] = useState(false);
  const [availableProjects, setAvailableProjects] = useState<ProjectLite[]>([]);

  // OK: Phone ergonomics
  const [notesExpanded, setNotesExpanded] = useState(false);

  const foremanWrapRef = useRef<HTMLDivElement | null>(null);
  const foremanInputRef = useRef<HTMLInputElement | null>(null);

  // OK: Measure the longest name and set dropdown width on mobile
  const measureSpanRef = useRef<HTMLSpanElement | null>(null);
  const [mobileDropdownPx, setMobileDropdownPx] = useState<number | null>(null);

  const handleDateChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const val = e.target.value;
    onDateChange(val || null);
  };

  const handleForemanChange: React.ChangeEventHandler<HTMLInputElement> = (
    e,
  ) => {
    onForemanChange(e.target.value);
    setShowForemanDropdown(true);
  };

  const handleColorChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const value = e.target.value.trim();
    if (e.target.type === "color" || /^#?[0-9a-f]{6}$/i.test(value)) {
      onColorChange(value.startsWith("#") ? value : `#${value}`);
    } else {
      onColorChange(value);
    }
  };

  const foremanNames = useMemo(
    () =>
      uniqueNamesPreserveOrderCaseInsensitive(
        (foremanOptions ?? []).map((o) => (o?.name ?? "").trim()),
      ),
    [foremanOptions],
  );

  // OK: Quick foreman chips = most recent 5 (parent already sends "used first")
  const quickForemen = useMemo(() => foremanNames.slice(0, 5), [foremanNames]);

  // OK: Measure longest name width (in px) for MOBILE dropdown only.
  const longestForemanName = useMemo(() => {
    let best = "";
    for (const n of foremanNames) {
      if ((n ?? "").length > best.length) best = n;
    }
    return best;
  }, [foremanNames]);

  useEffect(() => {
    if (!open) return;
    const el = measureSpanRef.current;
    if (!el) return;

    const padding = 12 * 2 + 8; // dropdown left/right padding + extra
    const w = el.offsetWidth + padding;

    const viewportMax = Math.max(240, window.innerWidth - 24);
    const clamped = Math.min(w, viewportMax);

    setMobileDropdownPx(clamped);
  }, [longestForemanName, foremanNames.length, open]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open || !showForemanDropdown) return;

    function onDocMouseDown(e: MouseEvent) {
      const wrap = foremanWrapRef.current;
      if (!wrap) return;
      if (wrap.contains(e.target as Node)) return;
      setShowForemanDropdown(false);
    }

    function onDocKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowForemanDropdown(false);
        foremanInputRef.current?.blur();
      }
    }

    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onDocKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onDocKeyDown);
    };
  }, [open, showForemanDropdown]);

  // OK: Prevent background scroll while modal open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Reset phone-only UI when modal opens
  useEffect(() => {
    setNotesExpanded(false);
  }, [open]);

  useEffect(() => {
    let cancelled = false;

    async function loadAvailableProjects() {
      if (!open || !supabase) return;

      const { data, error } = await supabase
        .from("projects")
        .select("id, name, capacity, description, paving_color_hex, is_archived")
        .eq("is_archived", false)
        .order("name");

      if (error) {
        console.error(
          "[CreatePavingJobModal] failed to load active projects",
          error,
        );
        return;
      }

      if (!cancelled) {
        setAvailableProjects((data ?? []) as ProjectLite[]);
      }
    }

    if (!open) {
      setAvailableProjects([]);
      return () => {
        cancelled = true;
      };
    }

    void loadAvailableProjects();

    return () => {
      cancelled = true;
    };
  }, [open]);

  const normalizedHex = clampHex6(colorHex);
  const selectedProject = useMemo(
    () => (projects ?? []).find((project) => project.id === projectId) ?? null,
    [projectId, projects],
  );
  const sortedProjects = useMemo(
    () =>
      [...(availableProjects ?? [])].sort((left, right) =>
        projectNameCollator.compare(left?.name ?? "", right?.name ?? ""),
      ),
    [availableProjects],
  );
  const selectedUnavailableProject = useMemo(() => {
    if (!projectId || !selectedProject) return null;
    return sortedProjects.some((project) => project.id === projectId)
      ? null
      : selectedProject;
  }, [projectId, selectedProject, sortedProjects]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      {/* hidden measurer (must match dropdown item typography) */}
      <span
        ref={measureSpanRef}
        className="fixed -left-[9999px] -top-[9999px] text-sm font-normal whitespace-nowrap"
        aria-hidden="true"
      >
        {longestForemanName || " "}
      </span>

      {/* 
        OK: FIX for mobile scroll:
        - make the sheet wrapper non-scrolling
        - the modal card is flex-col + min-h-0
        - the form area is flex-1 + min-h-0 + overflow-y-auto (this is the key)
      */}
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "w-full sm:max-w-md",
            "bg-white shadow-lg",
            "rounded-xl sm:rounded-lg",
            // OK: Use dynamic viewport height so iOS address bar doesn't break scroll
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden",
            // OK: CRITICAL: allow children to shrink and let inner scroller work
            "flex flex-col min-h-0",
          ].join(" ")}
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-semibold">
                {isEdit ? "Edit Paving Job" : "Create Paving Job"}
              </h2>

              <button
                type="button"
                className="rounded-md px-2 py-1 text-sm hover:bg-gray-100"
                onClick={onClose}
                disabled={saving}
                aria-label="Close"
              >
                x
              </button>
            </div>
          </div>

          {/* 
            OK: Scrollable form area (works on mobile now):
            - min-h-0 is required inside a flex column for overflow scrolling
            - overscroll-contain prevents scroll chaining to page behind
            - [-webkit-overflow-scrolling:touch] gives iOS momentum scrolling
          */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 [-webkit-overflow-scrolling:touch]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saving) onSave();
              }}
              className="space-y-3"
            >
              {/* Project */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Project <span className="text-red-600">*</span>
                </label>
                <select
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  value={projectId}
                  onChange={(e) => onProjectSelect(e.target.value)}
                  required
                >
                  <option value="">Select a project...</option>
                  <option value={newProjectOptionValue}>
                    + Create new project...
                  </option>
                  {selectedUnavailableProject ? (
                    <option value={selectedUnavailableProject.id}>
                      {selectedUnavailableProject.name} (Archived)
                    </option>
                  ) : null}
                  {sortedProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Scheduled Date
                </label>
                <input
                  type="date"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  value={date ?? ""}
                  onChange={handleDateChange}
                />
              </div>

              {/* Foreman */}
              <div ref={foremanWrapRef} className="relative">
                <label className="block text-sm font-medium text-gray-700">
                  Foreman
                </label>

                {/* Phone-only quick chips */}
                <div className="sm:hidden mt-2 flex flex-wrap gap-2">
                  {quickForemen.map((name) => {
                    const selected =
                      (foreman ?? "").trim().toLowerCase() ===
                      name.trim().toLowerCase();
                    return (
                      <button
                        key={name}
                        type="button"
                        className={[
                          "px-3 py-1.5 rounded-full text-xs border whitespace-nowrap",
                          selected
                            ? "bg-gray-100 border-gray-300 font-medium"
                            : "bg-white border-gray-200",
                        ].join(" ")}
                        onClick={() => {
                          onForemanChange(name);
                          setShowForemanDropdown(false);
                          foremanInputRef.current?.focus();
                        }}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-stretch gap-2">
                  <input
                    ref={foremanInputRef}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={foreman ?? ""}
                    onChange={handleForemanChange}
                    onFocus={() => setShowForemanDropdown(true)}
                    placeholder="Type or choose a foreman..."
                    autoComplete="off"
                  />

                  <button
                    type="button"
                    className="rounded-md border border-gray-300 px-3 text-sm bg-white hover:bg-gray-50"
                    aria-label="Show foreman options"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setShowForemanDropdown((v) => !v);
                      foremanInputRef.current?.focus();
                    }}
                  >
                    v
                  </button>
                </div>

                {showForemanDropdown && (
                  <div
                    className={[
                      "absolute z-50 mt-1 rounded-md border border-gray-200 bg-white shadow-lg",
                      "max-h-56 overflow-auto",
                      "sm:w-full",
                    ].join(" ")}
                    style={{
                      width: mobileDropdownPx
                        ? `${mobileDropdownPx}px`
                        : undefined,
                      maxWidth: "calc(100vw - 24px)",
                    }}
                  >
                    {foremanNames.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-gray-500">
                        No foreman options found.
                      </div>
                    ) : (
                      foremanNames.map((name) => {
                        const isSelected =
                          (foreman ?? "").trim().toLowerCase() ===
                          name.toLowerCase();

                        return (
                          <button
                            key={name}
                            type="button"
                            className={[
                              "w-full text-left px-3 py-2 text-sm hover:bg-gray-50",
                              "whitespace-nowrap",
                              isSelected ? "bg-gray-50 font-medium" : "",
                            ].join(" ")}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              onForemanChange(name);
                              setShowForemanDropdown(false);
                              foremanInputRef.current?.focus();
                            }}
                          >
                            {name}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                <p className="mt-1 text-[11px] text-gray-500">
                  This will be stored on the paving job as the foreman name.
                </p>
              </div>

              {/* Project Notes: phone = one-tap expand */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Project Notes
                </label>

                {/* Phone collapsed preview */}
                <div className="sm:hidden mt-2">
                  {!notesExpanded ? (
                    <button
                      type="button"
                      className="w-full text-left rounded-md border border-gray-300 px-3 py-2 text-sm bg-white hover:bg-gray-50"
                      onClick={() => setNotesExpanded(true)}
                    >
                      <div className="text-gray-700">
                        {notesSummary(projectNotes)}
                      </div>
                      <div className="mt-1 text-[11px] text-gray-500">
                        Tap to expand notes
                      </div>
                    </button>
                  ) : (
                    <div className="rounded-md border border-gray-300 p-2">
                      <AutoGrowTextarea
                        minRows={4}
                        value={projectNotes}
                        onChange={onProjectNotesChange}
                        placeholder="Notes for this paving job (shown on calendar/PDF)..."
                        className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm resize-none"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          className="text-xs underline underline-offset-2 text-gray-600"
                          onClick={() => setNotesExpanded(false)}
                        >
                          Collapse
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Desktop always visible */}
                <div className="hidden sm:block">
                  <AutoGrowTextarea
                    minRows={3}
                    value={projectNotes}
                    onChange={onProjectNotesChange}
                    placeholder="Notes for this paving job (shown on calendar/PDF)..."
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm resize-none"
                  />
                </div>
              </div>

              {/* Project Color */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Project Color
                </label>

                {/* Phone compact */}
                <div className="sm:hidden mt-2 flex items-center gap-2 rounded-md border border-gray-300 px-2 py-2">
                  <input
                    type="color"
                    className="h-9 w-11 cursor-pointer rounded border border-gray-200 bg-white"
                    value={normalizedHex}
                    onChange={handleColorChange}
                    aria-label="Pick color"
                  />
                  <input
                    className="flex-1 rounded-md border border-gray-200 px-2 py-2 text-sm font-mono"
                    value={normalizedHex}
                    onChange={handleColorChange}
                    inputMode="text"
                    aria-label="Color hex"
                  />
                </div>

                {/* Desktop (roomier) */}
                <div className="hidden sm:flex mt-1 items-center gap-2">
                  <input
                    type="color"
                    className="h-9 w-12 cursor-pointer rounded border border-gray-300 bg-white"
                    value={normalizedHex}
                    onChange={handleColorChange}
                  />
                  <input
                    className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={normalizedHex}
                    onChange={handleColorChange}
                  />
                </div>

                <p className="mt-1 text-[11px] text-gray-500">
                  This color is shared by all paving jobs for this project.
                </p>
              </div>

              {error && (
                <p className="whitespace-pre-line text-sm text-red-600">
                  {error}
                </p>
              )}

              {/* Spacer so last field never hides behind sticky footer */}
              <div className="h-10" />
            </form>
          </div>

          {/* Sticky footer actions */}
          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSave}
                className="rounded-md bg-[#0a2a5e] px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                disabled={saving || !projectId}
              >
                {saving
                  ? isEdit
                    ? "Saving..."
                    : "Creating..."
                  : isEdit
                    ? "Save"
                    : "Create"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
