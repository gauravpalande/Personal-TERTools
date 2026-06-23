// src/pages/gantt/types.ts

export type ZoomLevel = "day" | "week" | "month";

// OK: Allow blank ("") as the "no status" selectable state.
// OK: Keep "NLA" for backward-compat if old rows still contain it.
export type GanttProjectState = "Win" | "Contract" | "NTP" | "" | "NLA";

export type GanttProjectSource = "base" | "gantt_only";

export type GanttProject = {
  id: string;
  name: string;
  description: string | null;
  state: GanttProjectState;
  source?: GanttProjectSource;
  is_archived?: boolean;
};

export type Foreman = {
  id: string;
  full_name: string;
  role: string | null;
  designation: string | null;
};

export type Timeline = {
  id: string;
  project_id: string;
  foreman_id: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  hidden_while_archived?: boolean;
};

export type TimelineDraft = Omit<Timeline, "id">;

export type ProjectGanttOverride = {
  project_id: string;
  name_override: string | null;
  state_override: GanttProjectState | null;
  hidden: boolean;
  hidden_while_archived: boolean;
};

// ------------------------------
// OK: State label + color helpers
// ------------------------------
export function projectStateLabel(state: GanttProjectState): string {
  // Blank and legacy "NLA" render blank text
  if (state === "" || state === "NLA") return "";
  if (state === "Win") return "Bid Awarded";
  if (state === "Contract") return "Contract Issued";
  if (state === "NTP") return "Notice to Proceed";
  return "";
}

export function projectStateColor(state: GanttProjectState): string {
  // Gray for blank + legacy NLA
  if (state === "" || state === "NLA") return "#94a3b8"; // slate-400
  if (state === "Win") return "#2563eb"; // blue-600
  if (state === "Contract") return "#facc15"; // yellow-400
  if (state === "NTP") return "#16a34a"; // green-600
  return "#94a3b8";
}
