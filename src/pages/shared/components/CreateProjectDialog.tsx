import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../../supabaseClient";
import type { ProjectLite } from "../../shared/projectTypes";

export type ForemanOption = {
  id: string;
  name: string;
};

type ForemanSuggestionRow = {
  value: string;
  last_used_at: string;
};

type CreateProjectDialogProps = {
  open: boolean;
  onComplete: (project: ProjectLite) => void;
  onCancel: () => void;

  /**
   * Optional: list of employees with role "Foreman".
   * When provided (e.g. from the Paving Scheduler flow),
   * a "Paving Job Foreman" field will show suggestions.
   */
  foremanOptions?: ForemanOption[];

  /**
   * If provided, the initial paving job created for this project
   * will be scheduled on this date (YYYY-MM-DD).
   * When omitted, the paving job will be left unscheduled (null).
   */
  initialPavingJobDate?: string | null;

  /**
   * Paving job notes + color are controlled by the parent.
   * (PavingSchedulePage keeps these in its own state.)
   */
  pavingJobNotes: string;
  onPavingJobNotesChange: (value: string) => void;
  pavingJobColorHex: string;
  onPavingJobColorChange: (hex: string) => void;
};

// Keep Vac job color in sync with VacSchedulePage default
const DEFAULT_VAC_JOB_COLOR = "#0a2a5e";

function normalizeHex6(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  const candidate = raw.startsWith("#") ? raw : `#${raw}`;
  const match = /^#([0-9a-f]{6})$/i.exec(candidate);
  return match ? `#${match[1].toLowerCase()}` : "";
}

export function CreateProjectDialog({
  open,
  onComplete,
  onCancel,
  foremanOptions,
  initialPavingJobDate,
  pavingJobNotes,
  onPavingJobNotesChange,
  pavingJobColorHex,
  onPavingJobColorChange,
}: CreateProjectDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [location, setLocation] = useState("");
  const [foremanName, setForemanName] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Foreman suggestions from:
  // - v_employees_with_project (foremanOptions)
  // - paving_foreman_suggestions table (last 6 months)
  const [foremanSuggestions, setForemanSuggestions] = useState<string[]>([]);

  // Keep this as a simple alias for readability
  const foremanList = foremanOptions ?? [];

  // Shared helper: load / refresh suggestions from DB + options
  async function refreshForemanSuggestions() {
    if (!supabase) return;

    try {
      const { data, error } = await supabase
        .from("paving_foreman_suggestions")
        .select("value, last_used_at")
        .order("last_used_at", { ascending: false })
        .limit(50);

      if (error) {
        console.error(
          "[CreateProjectDialog] load foreman suggestions error",
          error,
        );
        return;
      }

      const rows = (data ?? []) as ForemanSuggestionRow[];

      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const filtered = rows.filter((row) => {
        if (!row.last_used_at) return false;
        const d = new Date(row.last_used_at);
        if (Number.isNaN(d.getTime())) return false;
        return d >= sixMonthsAgo;
      });

      const unique: string[] = [];

      // 1) All "official" foremen first (from foremanOptions)
      for (const opt of foremanList) {
        const v = (opt.name ?? "").trim();
        if (!v) continue;
        if (!unique.includes(v)) unique.push(v);
      }

      // 2) Then suggestions from DB (within last 6 months)
      for (const row of filtered) {
        const v = (row.value ?? "").trim();
        if (!v) continue;
        if (!unique.includes(v)) unique.push(v);
      }

      setForemanSuggestions(unique);
    } catch (err) {
      console.error(
        "[CreateProjectDialog] load foreman suggestions exception",
        err,
      );
    }
  }

  // Load persisted foreman suggestions from DB when dialog opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      await refreshForemanSuggestions();
      if (cancelled) return;
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, foremanOptions]);

  // When dialog opens, preset date/time and reset core fields.
  // NOTE: We DO NOT touch pavingJobNotes or pavingJobColorHex here;
  // those are controlled by the parent.
  useEffect(() => {
    if (!open) return;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");

    setStartDate(`${yyyy}-${mm}-${dd}`);
    setStartTime("07:00");

    setName("");
    setDescription("");
    setLocation("");
    setForemanName("");
    setError(null);
  }, [open]);

  // OK: Prevent background scroll while dialog open (mobile fix)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  async function upsertForemanSuggestion(value: string) {
    const trimmed = value.trim();
    if (!trimmed || !supabase) return;

    try {
      const { error } = await supabase
        .from("paving_foreman_suggestions")
        .insert({
          value: trimmed,
          last_used_at: new Date().toISOString(),
        });

      if (error) {
        console.error(
          "[CreateProjectDialog] insert foreman suggestion error",
          error,
        );
        return;
      }

      // Optimistically update local suggestions + re-sync from DB
      setForemanSuggestions((prev) => {
        const existing = prev.filter((v) => v !== trimmed);
        return [trimmed, ...existing];
      });

      await refreshForemanSuggestions();
    } catch (err) {
      console.error(
        "[CreateProjectDialog] insert foreman suggestion exception",
        err,
      );
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!supabase) {
      setError("Supabase client is not initialized.");
      return;
    }

    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const trimmedForeman =
        foremanName && foremanName.trim().length > 0
          ? foremanName.trim()
          : null;

      const projectPayload: any = {
        name: name.trim(),
        description: description.trim() || null,
        start_date: startDate || null,
        start_time: startTime || null,
        location_address: location.trim() || null,
      };

      // 1) Insert project
      const { data: projRow, error: projErr } = await supabase
        .from("projects")
        .insert(projectPayload)
        .select("id, name")
        .single();

      if (projErr || !projRow) {
        throw projErr ?? new Error("Failed to create project");
      }

      // 2) Create an initial paving job for this project.
      const pavingPayload = {
        project_id: projRow.id,
        scheduled_date: initialPavingJobDate ?? null,
        foreman: trimmedForeman,
        project_notes: pavingJobNotes.trim() || null,
        is_done: false,
        project_name_snapshot: projRow.name,
        job_color_hex: normalizeHex6(pavingJobColorHex) || null,
      };

      const { error: paveErr } = await supabase
        .from("paving_jobs")
        .insert(pavingPayload);

      if (paveErr) {
        console.error(
          "[CreateProjectDialog] paving_jobs insert error",
          paveErr,
        );
        const { error: rollbackErr } = await supabase
          .from("projects")
          .delete()
          .eq("id", projRow.id);

        if (rollbackErr) {
          console.error(
            "[CreateProjectDialog] project rollback after paving insert failed",
            rollbackErr,
          );
        }

        throw new Error(
          rollbackErr
            ? "Project was created, but the initial paving job could not be created and rollback failed. Please check the project list before retrying."
            : "Initial paving job could not be created. The project was not saved.",
        );
      }

      // 3) Create an initial UNSCHEDULED vacuum job for this project
      try {
        const vacPayload = {
          project_id: projRow.id,
          job_date: null,
          scheduled_date: null,
          division: "Vacuum",
          location: null,
          description: null,
          status: "scheduled",
          project_name_snapshot: projRow.name,
          job_hex_color: DEFAULT_VAC_JOB_COLOR,
        };

        const { error: vacErr } = await supabase
          .from("vac_jobs")
          .insert(vacPayload);

        if (vacErr) {
          console.error("[CreateProjectDialog] vac_jobs insert error", vacErr);
        }
      } catch (vacException) {
        console.error(
          "[CreateProjectDialog] vac_jobs insert exception",
          vacException,
        );
      }

      // 4) Persist foreman suggestion (for future dropdown values)
      if (trimmedForeman) {
        await upsertForemanSuggestion(trimmedForeman);
      }

      // 5) Return new project to caller as ProjectLite
      const newProject: ProjectLite = {
        id: projRow.id,
        name: projRow.name,
      } as ProjectLite;

      onComplete(newProject);

      // 6) Reset dialog internal state
      setName("");
      setDescription("");
      setStartDate("");
      setStartTime("");
      setLocation("");
      setForemanName("");
      setError(null);
    } catch (err: any) {
      console.error("[CreateProjectDialog] insert error", err);
      setError(err?.message ?? "Failed to create project. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancelClick() {
    if (isSaving) return;
    onCancel();

    setName("");
    setDescription("");
    setStartDate("");
    setStartTime("");
    setLocation("");
    setForemanName("");
    setError(null);
  }

  const safePavingJobColorHex =
    normalizeHex6(pavingJobColorHex) || DEFAULT_VAC_JOB_COLOR;

  function handlePavingJobColorInput(value: string) {
    const normalized = normalizeHex6(value);
    onPavingJobColorChange(normalized || value);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      {/* OK: Mobile: bottom sheet; Desktop: centered */}
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "w-full sm:max-w-md",
            "bg-white shadow-lg",
            "rounded-xl sm:rounded-lg",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden",
            "flex flex-col",
          ].join(" ")}
          role="dialog"
          aria-modal="true"
        >
          {/* OK: Sticky header */}
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-semibold">
                Create Project
              </h2>

              <button
                type="button"
                className="rounded-md px-2 py-1 text-sm hover:bg-gray-100"
                onClick={handleCancelClick}
                disabled={isSaving}
                aria-label="Close"
              >
                x
              </button>
            </div>
          </div>

          {/* OK: Scrollable content */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            <form
              id="create-project-form"
              onSubmit={handleSubmit}
              className="space-y-3"
            >
              {/* Project Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Project Name <span className="text-red-600">*</span>
                </label>
                <input
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm resize-none"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {/* Start Date / Time */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">
                    Start Time
                  </label>
                  <input
                    type="time"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Location Address
                </label>
                <textarea
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm resize-none"
                  rows={2}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. 123 Main St, Irvine, CA"
                />
              </div>

              {/* Paving Job Foreman */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Paving Job Foreman
                </label>
                <input
                  list="paving-foreman-suggestions"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  value={foremanName}
                  onChange={(e) => setForemanName(e.target.value)}
                  placeholder="Type foreman name..."
                />
                <datalist id="paving-foreman-suggestions">
                  {foremanSuggestions.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
                <p className="mt-1 text-[11px] text-gray-500">
                  You can type a new value or pick one from the list. Recently
                  used names (within 6 months) will appear here next time.
                </p>
              </div>

              {/* Paving Job Project Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Paving Job Project Notes
                </label>
                <textarea
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm resize-none"
                  rows={3}
                  value={pavingJobNotes}
                  onChange={(e) => onPavingJobNotesChange(e.target.value)}
                  placeholder="Notes for the paving job on this project..."
                />
              </div>

              {/* Paving Job Color */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Paving Job Color
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    className="h-8 w-12 cursor-pointer rounded border border-gray-300 bg-white"
                    value={safePavingJobColorHex}
                    onChange={(e) => handlePavingJobColorInput(e.target.value)}
                  />
                  <input
                    className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={pavingJobColorHex}
                    onChange={(e) => handlePavingJobColorInput(e.target.value)}
                    placeholder="#0a2a5e"
                  />
                </div>
                <p className="mt-1 text-[11px] text-gray-500">
                  This color will be used for paving jobs for this project in
                  the Paving Schedule.
                </p>
              </div>

              {error && (
                <p className="whitespace-pre-line text-sm text-red-600">
                  {error}
                </p>
              )}

              {/* spacer so content never hides behind sticky footer */}
              <div className="h-4" />
            </form>
          </div>

          {/* OK: Sticky footer actions (always visible on mobile) */}
          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                onClick={handleCancelClick}
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-project-form"
                formNoValidate={false}
                className="rounded-md bg-[#0a2a5e] px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                disabled={isSaving || !name.trim()}
              >
                {isSaving ? "Creating..." : "Create"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
