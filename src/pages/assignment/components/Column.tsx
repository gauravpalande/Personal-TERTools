// components/Column.tsx
import { Droppable, Draggable } from "@hello-pangea/dnd";
import { ProjectActionsMenu } from "../../shared/components/ProjectActionsMenu";
import { normRole } from "../utils/assignmentHelpers";
import { getEquipmentId } from "../../assignment/assignmentPageHelpers";

export type Employee = {
  id: string;
  full_name: string;
  role: string | null;
  is_available?: boolean;
  designation?: string | null;
  phone?: string | null; // phone for SMS
};

type ColumnMode = "employees" | "inventory" | "material";

// OK: natural sort so 2 < 10
const natCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

// OK: alphabetical key for equipment inside project columns
function getEquipmentSortKey(it: any): string {
  const eqptNo = it?.eqpt_no;
  if (typeof eqptNo === "string" && eqptNo.trim()) return eqptNo.trim();

  const full = it?.full_name;
  if (typeof full === "string" && full.trim()) return full.trim();

  const model = it?.model;
  const make = it?.make;
  const fallback = [model, make]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean)
    .join(" - ");
  return fallback || "";
}

const ROLE_LABELS: Record<string, string> = {
  PS: "PS",
  FM: "FM",
  OP: "OP",
  PL: "PL",
  LAB: "LAB",
  OTHER: "Other",
};

const ROLE_COLORS: Record<string, string> = {
  PS: "bg-indigo-200",
  FM: "bg-sky-200",
  OP: "bg-violet-200",
  PL: "bg-emerald-200",
  LAB: "bg-amber-200",
  OTHER: "bg-gray-200",
};

type ColumnProps = {
  id: string; // projectId or "unassigned"
  title: string;
  subtitle?: string;
  items: Employee[];
  roleCaps?: Record<string, number>;
  roleCounts?: Record<string, number>;
  mode?: ColumnMode;

  // Available column dblclick (edit employee)
  onEmployeeDblClick?: (emp: Employee) => void;

  // Project column dblclick (open notes modal)
  onEmployeeProjectDblClick?: (projectId: string, emp: Employee) => void;

  onEquipmentDblClick?: (emp: Employee) => void;

  onSendSms?: (projectId: string) => void;
  sendingSms?: boolean;

  projectStartDate?: string | null;
  projectStartTime?: string | null;
  projectLocationAddress?: string | null;

  onProjectDblClick?: () => void;
  onArchiveProject?: () => void;
  archivingProject?: boolean;
  canDeleteProject?: boolean;
  onDeleteProject?: () => void;

  assignmentNotes?: Record<string, string>;

  // OK: always show these at bottom for each PROJECT column
  employeeCount?: number;
  equipmentCount?: number;
  materialCount?: number;
};

function noteKey(projectId: string, employeeId: string) {
  return `${projectId}::${employeeId}`;
}

// --- Time helpers ---
function getHour24FromTimeString(time?: string | null): number | null {
  if (!time) return null;
  const trimmed = time.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  let isPm = false;

  if (upper.endsWith("AM") || upper.endsWith("PM")) {
    isPm = upper.endsWith("PM");
    const withoutSuffix = trimmed.replace(/am/i, "").replace(/pm/i, "").trim();
    const [h] = withoutSuffix.split(":");
    const hour12 = Number(h);
    if (Number.isNaN(hour12)) return null;

    if (isPm) return hour12 === 12 ? 12 : hour12 + 12;
    return hour12 === 12 ? 0 : hour12;
  }

  const [h] = trimmed.split(":");
  const hour24 = Number(h);
  if (Number.isNaN(hour24)) return null;
  return hour24;
}

function getNavyBgClass(startTime?: string | null) {
  const hour = getHour24FromTimeString(startTime);
  if (hour === null) return "bg-[#0a2a5e]";
  if (hour >= 5 && hour < 18) return "bg-[#1e3a8a]";
  return "bg-[#0a1a33]";
}

export function Column({
  id,
  title,
  subtitle,
  items,
  roleCaps = {},
  roleCounts = {},
  mode = "employees",
  onEmployeeDblClick,
  onEmployeeProjectDblClick,
  onEquipmentDblClick,
  onSendSms,
  sendingSms = false,
  projectStartDate,
  projectStartTime,
  projectLocationAddress,
  onProjectDblClick,
  onArchiveProject,
  archivingProject = false,
  canDeleteProject = true,
  onDeleteProject,
  assignmentNotes,
  employeeCount = 0,
  equipmentCount = 0,
  materialCount = 0,
}: ColumnProps) {
  const resolvedMode: ColumnMode = mode ?? "employees";
  const isEmployeesMode = resolvedMode === "employees";
  const isMaterialMode = resolvedMode === "material";
  const isAvailable = id === "unassigned";

  const hasLocation = !isAvailable && !!projectLocationAddress;
  const encodedAddr = hasLocation
    ? encodeURIComponent(projectLocationAddress as string)
    : null;

  const mapEmbedSrc = encodedAddr
    ? `https://www.google.com/maps?q=${encodedAddr}&output=embed`
    : null;

  const mapLink = encodedAddr
    ? `https://www.google.com/maps/search/?api=1&query=${encodedAddr}`
    : null;

  const displayDate = projectStartDate || null;
  const displayTime = projectStartTime || null;

  const navyBgClass = !isAvailable ? getNavyBgClass(projectStartTime) : "";

  // Build ordered key list
  let keysSet: Set<string>;

  if (isEmployeesMode) {
    keysSet = new Set<string>([
      ...Object.keys(roleCaps).map((r) => r.toUpperCase()),
      ...items.map((e) => normRole(e.role ?? e.designation)),
    ]);
  } else if (isMaterialMode) {
    keysSet = new Set<string>(["Materials"]);
  } else {
    const catSet = new Set<string>();
    for (const it of items) {
      const catRaw = (it as any).category_name ?? it.designation ?? "Other";
      const cat = String(catRaw || "Other").trim() || "Other";
      catSet.add(cat);
    }
    keysSet = catSet;
  }

  const employeeOrder = ["PS", "FM", "OP", "PL", "LAB", "OTHER"];

  const roleList = isEmployeesMode
    ? [...keysSet].sort((a, b) => {
        const ai = employeeOrder.indexOf(a);
        const bi = employeeOrder.indexOf(b);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      })
    : // OK: inventory categories alphabetical (natural)
      [...keysSet].sort((a, b) => natCollator.compare(a, b));

  const grouped: Record<string, Employee[]> = {};

  if (isEmployeesMode) {
    for (const e of items) {
      const r = normRole(e.role ?? e.designation);
      (grouped[r] ||= []).push(e);
    }
  } else if (isMaterialMode) {
    grouped.Materials = [...items].sort((a: any, b: any) =>
      natCollator.compare(String(a.full_name ?? a.name ?? ""), String(b.full_name ?? b.name ?? "")),
    );
  } else {
    for (const e of items) {
      const catRaw = (e as any).category_name ?? e.designation ?? "Other";
      const cat = String(catRaw || "Other").trim() || "Other";
      (grouped[cat] ||= []).push(e);
    }

    // OK: inventory items within each category alphabetical (render-safe)
    for (const k of Object.keys(grouped)) {
      grouped[k] = [...grouped[k]].sort((a: any, b: any) =>
        natCollator.compare(getEquipmentSortKey(a), getEquipmentSortKey(b)),
      );
    }
  }

  const totalCap = isEmployeesMode
    ? Object.values(roleCaps).reduce((a, b) => a + b, 0)
    : 0;

  let runningIndex = 0;
  const canShowSmsButton = !isAvailable && !!onSendSms;

  return (
    <div className="col-span-1 rounded-2xl overflow-hidden border border-gray-200 shadow-sm flex flex-col">
      {/* Header */}
      <div
        className={`px-4 py-2 flex items-center justify-between ${
          isAvailable
            ? "bg-gray-100 text-gray-900"
            : `${navyBgClass} text-white`
        }`}
      >
        <div
          className={`min-w-0 ${
            !isAvailable && onProjectDblClick ? "cursor-pointer" : ""
          }`}
          onDoubleClick={!isAvailable ? onProjectDblClick : undefined}
          title={!isAvailable ? "Double-click to edit project" : undefined}
        >
          <h2 className="text-base font-semibold leading-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <div
              className={`text-xs ${
                isAvailable ? "text-gray-600" : "text-white/80"
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isAvailable ? (
            <ProjectActionsMenu
              onArchiveProject={onArchiveProject}
              onDeleteProject={onDeleteProject}
              disabled={archivingProject}
              canDeleteProject={canDeleteProject}
            />
          ) : null}

          {canShowSmsButton && isEmployeesMode && (
            <button
              type="button"
              onClick={() => onSendSms?.(id)}
              disabled={sendingSms || items.length === 0}
              title={
                items.length === 0
                  ? "No employees assigned"
                  : "Send SMS to all assigned employees"
              }
              className={`inline-flex items-center justify-center rounded-md border px-2 py-1 text-[11px] md:text-xs ${
                sendingSms || items.length === 0
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed border-gray-300"
                  : "bg-white text-[#0a2a5e] hover:bg-blue-50 border-gray-300"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 mr-1"
                aria-hidden="true"
              >
                <path
                  d="M4 5h16a1 1 0 0 1 1 1v10.5a1 1 0 0 1-1.6.8L15 14H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
              {sendingSms ? "Sending..." : "Message"}
            </button>
          )}
        </div>
      </div>

      {/* Project info block */}
      {!isAvailable &&
        (displayDate || displayTime || projectLocationAddress) && (
          <div
            className={`px-4 pt-2 pb-3 ${navyBgClass} text-xs text-white space-y-2`}
          >
            {(displayDate || displayTime) && (
              <div className="flex flex-wrap gap-2">
                {displayDate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10">
                    <span className="font-semibold">Start Date:</span>
                    <span>{displayDate}</span>
                  </span>
                )}
                {displayTime && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10">
                    <span className="font-semibold">Start Time:</span>
                    <span>{displayTime}</span>
                  </span>
                )}
              </div>
            )}

            {projectLocationAddress && (
              <div className="space-y-1">
                <div className="text-[11px] leading-snug">
                  <span className="font-semibold">Location: </span>
                  <span className="whitespace-pre-line">
                    {projectLocationAddress}
                  </span>
                </div>

                {mapEmbedSrc && mapLink && (
                  <div className="mt-1">
                    <div className="relative rounded-md overflow-hidden border border-white/40 bg-white/5">
                      <iframe
                        title={`${title} location map`}
                        src={mapEmbedSrc}
                        className="w-full h-24 md:h-32 border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open ${title} in Google Maps`}
                        className="absolute inset-0"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      {!isAvailable && <div className="h-[1px] bg-white" />}

      <Droppable droppableId={id}>
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 p-3 min-h-[300px] transition-colors ${
              isAvailable
                ? "bg-white text-gray-900"
                : `${navyBgClass} text-white`
            }`}
          >
            <div className="space-y-3">
              {roleList.map((roleKey) => {
                const itemsForRole = grouped[roleKey] ?? [];

                const cap = isEmployeesMode ? (roleCaps[roleKey] ?? 0) : 0;
                const count = isEmployeesMode
                  ? (roleCounts[roleKey] ?? itemsForRole.length)
                  : itemsForRole.length;

                const color = isEmployeesMode
                  ? (ROLE_COLORS[roleKey] ?? ROLE_COLORS.OTHER)
                  : "bg-slate-200";

                const headerLabel = isEmployeesMode
                  ? (ROLE_LABELS[roleKey] ?? roleKey)
                  : roleKey;

                const totalItems = items.length || 1;

                let baseH: number;
                if (isEmployeesMode) {
                  baseH =
                    cap > 0 && totalCap > 0
                      ? Math.max(64, Math.round((cap / totalCap) * 240))
                      : Math.max(
                          64,
                          Math.round(
                            (Math.max(itemsForRole.length, 1) / totalItems) *
                              240,
                          ),
                        );
                } else {
                  baseH = Math.max(
                    64,
                    Math.round(
                      (Math.max(itemsForRole.length, 1) / totalItems) * 200,
                    ),
                  );
                }

                return (
                  <div
                    key={roleKey}
                    className="rounded-lg overflow-hidden border border-white/40"
                  >
                    <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold bg-white/20">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block w-2 h-2 rounded-full ${color}`}
                        />
                        <span>{headerLabel}</span>
                      </div>
                      <div className="opacity-90">
                        {cap && isEmployeesMode
                          ? `${count}/${cap}`
                          : `${count}`}
                      </div>
                    </div>

                    <div
                      className={`p-2 ${color} bg-opacity-60`}
                      style={{ minHeight: baseH }}
                    >
                      {itemsForRole.map((e) => {
                        const idx = runningIndex++;

                        let primary = e.full_name;

                        if (isMaterialMode) {
                          primary = `${(e as any).full_name ?? (e as any).name ?? "Material"} (${Number((e as any).quantity ?? 0)})`;
                        } else if (!isEmployeesMode) {
                          const label =
                            e.full_name && e.full_name.trim().length > 0
                              ? e.full_name
                              : [
                                  (e as any).eqpt_no,
                                  (e as any).model,
                                  (e as any).make,
                                ]
                                  .map((part) =>
                                    part ? String(part).trim() : "",
                                  )
                                  .filter(Boolean)
                                  .join(" - ") || "Equipment";
                          primary = label;
                        }

                        // OK: Notes only for EMPLOYEES in PROJECT columns
                        const isEmployeeProjectColumn =
                          !isAvailable && isEmployeesMode;

                        const noteVal =
                          isEmployeeProjectColumn && assignmentNotes
                            ? (assignmentNotes[noteKey(id, e.id)] ?? "")
                            : "";

                        const hasNote = noteVal.trim().length > 0;

                        // OK: Stable id across inventory shape
                        const stableId = isEmployeesMode || isMaterialMode
                          ? String(e.id)
                          : getEquipmentId(e);

                        /**
                         * OK: CRITICAL FIX:
                         * Equipment in project columns MUST NOT use `emp:${id}`.
                         * Otherwise it duplicates with the left Available list and disappears/breaks DnD.
                         *
                         * Match the Employee pattern:
                         *  - Project columns => asgn:<projectId>:<itemId>
                         *  - Available column => emp:<itemId>
                         */
                        const dragId = !isAvailable
                          ? `asgn:${id}:${stableId}`
                          : isMaterialMode
                            ? `mat:${stableId}`
                            : `emp:${stableId}`;

                        return (
                          <Draggable
                            key={dragId}
                            draggableId={dragId}
                            index={idx}
                            isDragDisabled={!stableId}
                          >
                            {(prov) => (
                              <div
                                ref={prov.innerRef}
                                {...prov.draggableProps}
                                {...prov.dragHandleProps}
                                onDoubleClick={() => {
                                  if (isEmployeesMode) {
                                    if (!isAvailable)
                                      onEmployeeProjectDblClick?.(id, e);
                                    else onEmployeeDblClick?.(e);
                                  } else {
                                    onEquipmentDblClick?.(e);
                                  }
                                }}
                                className="rounded-md border bg-white px-3 py-2 text-sm text-gray-900 shadow-sm cursor-grab active:cursor-grabbing mb-2 select-none"
                                title={primary}
                              >
                                {isEmployeesMode ? (
                                  <div className="font-semibold truncate whitespace-nowrap overflow-hidden">
                                    {primary}
                                  </div>
                                ) : (
                                  <div className="font-semibold">{primary}</div>
                                )}

                                {isEmployeeProjectColumn && hasNote && (
                                  <div className="mt-2">
                                    <div className="text-[11px] font-semibold text-gray-600 mb-1">
                                      Notes
                                    </div>
                                    <div className="text-[12px] text-gray-700 whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5">
                                      {noteVal}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </Draggable>
                        );
                      })}

                      {itemsForRole.length === 0 && (
                        <div className="text-[11px] text-gray-700 italic opacity-70">
                          Drop {headerLabel} here
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {!isAvailable && (
        <div className={`border-t border-white/20 ${navyBgClass} text-white`}>
          <div className="px-3 py-2 text-[11px] flex items-center justify-between">
            <span className="text-white/80">
              Employees:{" "}
              <span className="font-semibold text-white">{employeeCount}</span>
            </span>
            <span className="text-white/80">
              Equipment:{" "}
              <span className="font-semibold text-white">{equipmentCount}</span>
            </span>
            <span className="text-white/80">
              Material:{" "}
              <span className="font-semibold text-white">{materialCount}</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
