// src/pages/gantt/api.ts
import { supabase } from "../../../supabaseClient";
import type {
  Timeline,
  TimelineDraft,
  ProjectGanttOverride,
  GanttProject,
  GanttProjectState,
} from "./types";

function requireSupabase() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

/** OK: Your real table names */
const TIMELINES_TABLE = "project_timelines";
const OVERRIDES_TABLE = "project_gantt_overrides";

/** OK: New foreman rows table (dedicated to Project Gantt page) */
const GANTT_FOREMEN_TABLE = "gantt_foremen";

/** OK: New Project Gantt only projects table */
const GANTT_ONLY_PROJECTS_TABLE = "project_gantt_only_projects";

/** OK: Existing base projects table */
const PROJECTS_TABLE = "projects";

/** OK: Marker stored in mirrored base-project rows */
const GANTT_ONLY_PROJECT_MARKER = "__GANTT_ONLY_PROJECT__";

export type GanttForemanRow = {
  id: string;
  full_name: string;
  hidden: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

export type GanttForemanDraft = {
  full_name: string;
  hidden?: boolean;
};

export type GanttForemanPatch = {
  full_name?: string;
  hidden?: boolean;
};

function normalizeState(v: any): GanttProjectState {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "win") return "Win";
  if (s === "contract") return "Contract";
  if (s === "ntp") return "NTP";
  if (s === "nla") return "NLA";
  return "";
}

function toTimeline(row: any): Timeline {
  return {
    ...(row as Timeline),
    id: String(row.id),
    project_id: String(row.project_id),
    foreman_id: String(row.foreman_id),
    start_date: String(row.start_date),
    end_date: String(row.end_date),
    hidden_while_archived: !!row.hidden_while_archived,
  };
}

function toOverride(row: any): ProjectGanttOverride {
  return {
    ...(row as ProjectGanttOverride),
    project_id: String(row.project_id),
    name_override: row.name_override ?? null,
    state_override: row.state_override ?? null,
    hidden: !!row.hidden,
    hidden_while_archived: !!row.hidden_while_archived,
  };
}

function toForemanRow(row: any): GanttForemanRow {
  return {
    id: String(row.id),
    full_name: String(row.full_name ?? ""),
    hidden: !!row.hidden,
    created_at: row.created_at ? String(row.created_at) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
  };
}

function toGanttOnlyProject(row: any): GanttProject {
  return {
    id: String(row.id),
    name: String(row.name ?? "Project"),
    description: row.description ?? null,
    state: normalizeState(row.state),
    source: "gantt_only",
  };
}

function buildMirrorDescription(description?: string | null) {
  const extra = String(description ?? "").trim();
  return extra
    ? `${GANTT_ONLY_PROJECT_MARKER} | ${extra}`
    : GANTT_ONLY_PROJECT_MARKER;
}

/**
 * OK: Mirror every Gantt-only project into public.projects with the SAME id
 * so project_timelines.project_id FK to projects(id) succeeds.
 *
 * Note:
 * - public.projects.state does NOT allow blank, so blank/NLA in Gantt-only
 *   is mirrored as "NLA" in public.projects.
 */
async function upsertMirrorProjectRow(input: {
  id: string;
  name: string;
  description?: string | null;
  state?: GanttProjectState;
}): Promise<void> {
  const sb = requireSupabase();

  const mirrorState =
    input.state === "" || input.state == null || input.state === "NLA"
      ? "NLA"
      : input.state;

  const payload = {
    id: input.id,
    name: input.name.trim(),
    description: buildMirrorDescription(input.description ?? null),
    state: mirrorState,
  };

  const { error } = await sb
    .from(PROJECTS_TABLE)
    .upsert(payload, { onConflict: "id" });

  if (error) throw error;
}

async function deleteMirrorProjectRow(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from(PROJECTS_TABLE).delete().eq("id", id);
  if (error) throw error;
}

/** ---------------- TIMELINES ---------------- */

export async function fetchTimelines(): Promise<Timeline[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from(TIMELINES_TABLE)
    .select("*")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map(toTimeline);
}

export async function createTimeline(draft: TimelineDraft): Promise<Timeline> {
  const sb = requireSupabase();

  const payload: any = {
    project_id: draft.project_id,
    foreman_id: draft.foreman_id,
    start_date: draft.start_date,
    end_date: draft.end_date,
  };

  const { data, error } = await sb
    .from(TIMELINES_TABLE)
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return toTimeline(data);
}

export async function updateTimeline(
  id: string,
  patch: Partial<TimelineDraft>,
): Promise<Timeline> {
  const sb = requireSupabase();

  const payload: any = {};
  if (patch.project_id !== undefined) payload.project_id = patch.project_id;
  if (patch.foreman_id !== undefined) payload.foreman_id = patch.foreman_id;
  if (patch.start_date !== undefined) payload.start_date = patch.start_date;
  if (patch.end_date !== undefined) payload.end_date = patch.end_date;

  const { data, error } = await sb
    .from(TIMELINES_TABLE)
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return toTimeline(data);
}

export async function hideArchivedTimeline(id: string): Promise<Timeline> {
  const sb = requireSupabase();

  const { data, error } = await sb
    .from(TIMELINES_TABLE)
    .update({ hidden_while_archived: true })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return toTimeline(data);
}

export async function deleteTimeline(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from(TIMELINES_TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function hideArchivedTimelinesByProject(
  projectId: string,
): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from(TIMELINES_TABLE)
    .update({ hidden_while_archived: true })
    .eq("project_id", projectId);
  if (error) throw error;
}

export async function deleteTimelinesByProject(
  projectId: string,
): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from(TIMELINES_TABLE)
    .delete()
    .eq("project_id", projectId);
  if (error) throw error;
}

/** ---------------- PROJECT OVERRIDES ---------------- */

export async function fetchProjectGanttOverrides(): Promise<
  ProjectGanttOverride[]
> {
  const sb = requireSupabase();

  const { data, error } = await sb
    .from(OVERRIDES_TABLE)
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(toOverride);
}

export async function upsertProjectGanttOverride(
  projectId: string,
  draft: {
    name_override?: string | null;
    state_override?: string | null;
    hidden?: boolean;
    hidden_while_archived?: boolean;
  },
): Promise<ProjectGanttOverride> {
  const sb = requireSupabase();

  const payload: any = { project_id: projectId };
  if (draft.name_override !== undefined) {
    payload.name_override = draft.name_override;
  }
  if (draft.state_override !== undefined) {
    payload.state_override = draft.state_override;
  }
  if (draft.hidden !== undefined) {
    payload.hidden = !!draft.hidden;
  }
  if (draft.hidden_while_archived !== undefined) {
    payload.hidden_while_archived = !!draft.hidden_while_archived;
  }

  const { data, error } = await sb
    .from(OVERRIDES_TABLE)
    .upsert(payload, { onConflict: "project_id" })
    .select("*")
    .single();

  if (error) throw error;
  return toOverride(data);
}

export async function hideProjectFromGantt(
  projectId: string,
): Promise<ProjectGanttOverride> {
  return upsertProjectGanttOverride(projectId, {
    hidden: true,
    name_override: null,
    state_override: null,
  });
}

export async function hideArchivedProjectFromGantt(
  projectId: string,
): Promise<ProjectGanttOverride> {
  return upsertProjectGanttOverride(projectId, {
    hidden_while_archived: true,
  });
}

/** ---------------- GANTT FOREMEN (DEDICATED TABLE) ---------------- */

export async function fetchGanttForemen(
  includeHidden = false,
): Promise<GanttForemanRow[]> {
  const sb = requireSupabase();

  let q = sb.from(GANTT_FOREMEN_TABLE).select("*").order("full_name", {
    ascending: true,
  });

  if (!includeHidden) q = q.eq("hidden", false);

  const { data, error } = await q;
  if (error) throw error;

  return (data ?? []).map(toForemanRow);
}

export async function createGanttForeman(
  draft: GanttForemanDraft,
): Promise<GanttForemanRow> {
  const sb = requireSupabase();

  const payload: any = {
    full_name: draft.full_name,
    hidden: !!draft.hidden,
  };

  const { data, error } = await sb
    .from(GANTT_FOREMEN_TABLE)
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return toForemanRow(data);
}

export async function updateGanttForeman(
  id: string,
  patch: GanttForemanPatch,
): Promise<GanttForemanRow> {
  const sb = requireSupabase();

  const payload: any = {};
  if (patch.full_name !== undefined) payload.full_name = patch.full_name;
  if (patch.hidden !== undefined) payload.hidden = !!patch.hidden;

  const { data, error } = await sb
    .from(GANTT_FOREMEN_TABLE)
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return toForemanRow(data);
}

export async function deleteGanttForeman(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from(GANTT_FOREMEN_TABLE).delete().eq("id", id);
  if (error) throw error;
}

/** ---------------- GANTT-ONLY PROJECTS ---------------- */

export async function fetchGanttOnlyProjects(): Promise<GanttProject[]> {
  const sb = requireSupabase();

  const { data, error } = await sb
    .from(GANTT_ONLY_PROJECTS_TABLE)
    .select("id, name, description, state")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []).map(toGanttOnlyProject);
}

export async function createGanttOnlyProject(draft: {
  name: string;
  description?: string | null;
  state?: GanttProjectState;
}): Promise<GanttProject> {
  const sb = requireSupabase();

  const payload: any = {
    name: draft.name.trim(),
    description: draft.description ?? null,
    state: draft.state === "NLA" ? "" : (draft.state ?? ""),
  };

  const { data, error } = await sb
    .from(GANTT_ONLY_PROJECTS_TABLE)
    .insert(payload)
    .select("id, name, description, state")
    .single();

  if (error) throw error;

  // OK: Mirror into public.projects with same id so FK from project_timelines works
  await upsertMirrorProjectRow({
    id: String(data.id),
    name: data.name ?? "Project",
    description: data.description ?? null,
    state: normalizeState(data.state),
  });

  return toGanttOnlyProject(data);
}

export async function updateGanttOnlyProject(
  id: string,
  patch: {
    name?: string;
    description?: string | null;
    state?: GanttProjectState;
  },
): Promise<GanttProject> {
  const sb = requireSupabase();

  const payload: any = {};
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.description !== undefined) payload.description = patch.description;
  if (patch.state !== undefined) {
    payload.state = patch.state === "NLA" ? "" : patch.state;
  }

  const { data, error } = await sb
    .from(GANTT_ONLY_PROJECTS_TABLE)
    .update(payload)
    .eq("id", id)
    .select("id, name, description, state")
    .single();

  if (error) throw error;

  // OK: Keep mirror row in sync
  await upsertMirrorProjectRow({
    id: String(data.id),
    name: data.name ?? "Project",
    description: data.description ?? null,
    state: normalizeState(data.state),
  });

  return toGanttOnlyProject(data);
}

export async function deleteGanttOnlyProject(id: string): Promise<void> {
  const sb = requireSupabase();

  const { error } = await sb
    .from(GANTT_ONLY_PROJECTS_TABLE)
    .delete()
    .eq("id", id);

  if (error) throw error;

  // OK: Remove mirrored base-project row too
  await deleteMirrorProjectRow(id);
}
