// src/pages/gantt/ProjectPalette.tsx
import { Draggable, Droppable } from "@hello-pangea/dnd";
import type { GanttProject } from "./types";
import { projectStateColor, projectStateLabel } from "./types";

/**
 * OK: Special projects MUST be REAL UUIDs because project_timelines.project_id is uuid.
 * Ensure these rows exist in public.projects via the provided SQL migration.
 */
const SPECIAL_PAVING_PROJECT_ID = "00000000-0000-0000-0000-000000000999";
const SPECIAL_PAVING_NAME = "Paving Schedule";

const SPECIAL_POTHOLING_PROJECT_ID = "00000000-0000-0000-0000-000000000998";
const SPECIAL_POTHOLING_NAME = "Potholing";

// OK: Keep normal blank/NLA projects as sky blue
const DEFAULT_STATE_BG = "#00B0F0"; // Excel Sky Blue
const DEFAULT_STATE_FG = "#111827"; // dark text

// OK: Gantt-only projects should always be purple with white text
const GANTT_ONLY_BG = "#4C1D95"; // dark purple
const GANTT_ONLY_FG = "#FFFFFF"; // white

function normalize(s: any) {
  return String(s ?? "")
    .trim()
    .toLowerCase();
}

function isBlankState(state: any) {
  const s = String(state ?? "").trim();
  return s === "" || s.toLowerCase() === "nla";
}

function isGanttOnlyProject(project: GanttProject) {
  return project.source === "gantt_only";
}

function stateBg(state: any) {
  return isBlankState(state) ? DEFAULT_STATE_BG : projectStateColor(state);
}

function stateFg(state: any) {
  if (String(state ?? "") === "Contract") return "#111827";
  if (isBlankState(state)) return DEFAULT_STATE_FG;
  return "white";
}

type SpecialKind = "paving" | "potholing" | null;

function specialKindForProjectId(id: string): SpecialKind {
  if (String(id) === SPECIAL_PAVING_PROJECT_ID) return "paving";
  if (String(id) === SPECIAL_POTHOLING_PROJECT_ID) return "potholing";
  return null;
}

function specialChipStyle(kind: Exclude<SpecialKind, null>) {
  if (kind === "paving") {
    const stripe =
      "repeating-linear-gradient(135deg, rgba(17,24,39,0.92) 0 10px, rgba(17,24,39,0.78) 10px 20px)";
    const accent =
      "linear-gradient(90deg, rgba(250,204,21,0.95), rgba(250,204,21,0.65))";
    return {
      color: "#F9FAFB",
      backgroundImage: `${accent}, ${stripe}`,
      border: "1px solid rgba(17,24,39,0.25)",
      icon: "Paving",
      name: SPECIAL_PAVING_NAME,
    };
  }

  const stripe =
    "repeating-linear-gradient(135deg, rgba(124,45,18,0.92) 0 10px, rgba(124,45,18,0.78) 10px 20px)";
  const accent =
    "linear-gradient(90deg, rgba(234,88,12,0.95), rgba(234,88,12,0.60))";
  return {
    color: "#FFF7ED",
    backgroundImage: `${accent}, ${stripe}`,
    border: "1px solid rgba(124,45,18,0.28)",
    icon: "Potholing",
    name: SPECIAL_POTHOLING_NAME,
  };
}

export function ProjectPalette({
  projects,
  search,
  onSearch,
  onProjectDoubleClick,
  onAddGanttProject,
}: {
  projects: GanttProject[];
  search: string;
  onSearch: (v: string) => void;
  onProjectDoubleClick: (projectId: string) => void;
  onAddGanttProject?: () => void;
}) {
  const q = normalize(search);
  const list = Array.isArray(projects) ? projects : [];

  const specialPaving = list.find(
    (p) => String(p.id) === SPECIAL_PAVING_PROJECT_ID,
  );
  const specialPotholing = list.find(
    (p) => String(p.id) === SPECIAL_POTHOLING_PROJECT_ID,
  );

  const rest = list.filter(
    (p) =>
      String(p.id) !== SPECIAL_PAVING_PROJECT_ID &&
      String(p.id) !== SPECIAL_POTHOLING_PROJECT_ID,
  );

  const filteredSpecials: GanttProject[] = [];
  if (
    specialPaving &&
    (!q ||
      `${SPECIAL_PAVING_NAME} paving schedule`.toLowerCase().includes(q) ||
      `${specialPaving.name ?? ""} ${specialPaving.state ?? ""}`
        .toLowerCase()
        .includes(q))
  ) {
    filteredSpecials.push(specialPaving);
  }
  if (
    specialPotholing &&
    (!q ||
      `${SPECIAL_POTHOLING_NAME} potholing`.toLowerCase().includes(q) ||
      `${specialPotholing.name ?? ""} ${specialPotholing.state ?? ""}`
        .toLowerCase()
        .includes(q))
  ) {
    filteredSpecials.push(specialPotholing);
  }

  const filteredRest = q
    ? rest.filter((p) => `${p.name} ${p.state}`.toLowerCase().includes(q))
    : rest;

  // OK: Defensive dedupe by project id
  const items: GanttProject[] = (() => {
    const merged = [...filteredSpecials, ...filteredRest];
    const seen = new Set<string>();
    const out: GanttProject[] = [];

    for (const p of merged) {
      const key = String(p.id);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }

    return out;
  })();

  return (
    <div className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="font-semibold text-sm">Projects</div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full sm:w-[220px] rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:ring focus:ring-blue-200"
          />

          {onAddGanttProject && (
            <button
              type="button"
              onClick={onAddGanttProject}
              className="rounded-md border bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
              title="Add project for Project Gantt page only"
            >
              + Add Gantt Project
            </button>
          )}
        </div>
      </div>

      <Droppable droppableId="palette" direction="horizontal">
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="mt-3 flex flex-wrap gap-2"
          >
            {items.map((p, idx) => {
              const kind = specialKindForProjectId(String(p.id));
              const isSpecial = kind != null;
              const isGanttOnly = isGanttOnlyProject(p);

              const bg = isGanttOnly ? GANTT_ONLY_BG : stateBg(p.state);
              const fg = isGanttOnly ? GANTT_ONLY_FG : stateFg(p.state);
              const label = projectStateLabel(p.state);

              const special = isSpecial ? specialChipStyle(kind) : null;

              return (
                <Draggable
                  draggableId={`project:${p.id}`}
                  index={idx}
                  key={p.id}
                >
                  {(drag, snapshot) => (
                    <div
                      ref={drag.innerRef}
                      {...drag.draggableProps}
                      {...drag.dragHandleProps}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-grab active:cursor-grabbing select-none"
                      style={{
                        ...(drag.draggableProps.style as any),
                        ...(isSpecial
                          ? {
                              color: special!.color,
                              backgroundImage: special!.backgroundImage,
                              border: special!.border,
                            }
                          : {
                              background: bg,
                              color: fg,
                            }),
                        boxShadow: snapshot.isDragging
                          ? "0 10px 20px rgba(0,0,0,0.18)"
                          : undefined,
                      }}
                      title={
                        isSpecial
                          ? `${special!.name} (Special)`
                          : `${p.name}${label ? ` (${label})` : ""}`
                      }
                      onDoubleClick={() => onProjectDoubleClick(p.id)}
                    >
                      {isSpecial ? (
                        <>
                          <span className="mr-1" aria-hidden="true">
                            {special!.icon}
                          </span>
                          {special!.name}
                          <span className="ml-2 opacity-80">- Special</span>
                        </>
                      ) : (
                        <>
                          {p.name}
                          {label ? (
                            <span className="ml-2 opacity-80">- {label}</span>
                          ) : null}
                        </>
                      )}
                    </div>
                  )}
                </Draggable>
              );
            })}

            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {(!specialPaving || !specialPotholing) && (
        <div className="mt-2 text-[11px] text-slate-500">
          Note: Special chips will appear after the DB project rows are created:{" "}
          {!specialPaving ? `"${SPECIAL_PAVING_NAME}"` : null}
          {!specialPaving && !specialPotholing ? " and " : null}
          {!specialPotholing ? `"${SPECIAL_POTHOLING_NAME}"` : null}.
        </div>
      )}
    </div>
  );
}
