// hooks/usePavingLogs.ts
import { useCallback, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import { normalizePavingLogAction } from "../logActions";
import type { PavingLogEntry, PavingLogAction } from "../types";

type Mode = "paving" | "vac";

const LOCAL_LOG_LIMIT = 500;
const REMOTE_LOG_LIMIT = 500;

type UsePavingLogsArgs = {
  actor: string | null;
  projects: Array<{ id: string; name: string }>;
  mode?: Mode;
};

function normalizeActionForDb(action: PavingLogAction): string {
  return String(action).toUpperCase();
}

// DB row shape (loose)
type LogRow = {
  id: string;
  at: string;
  actor: string | null;
  action: string;
  from_value: string | null;
  to_value: string | null;
  source: string | null;
  job_id: string;
  job_title?: string | null;
};

// OK: helper
function uniqStrings(xs: Array<string | null | undefined>) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    const s = String(x ?? "").trim();
    if (!s) continue;
    if (seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

function normalizeSourceFromDb(raw: unknown): "local" | "realtime" {
  const s = String(raw ?? "").toLowerCase().trim();
  return s === "realtime" ? "realtime" : "local";
}

function toPavingLogEntry(
  row: any,
  jobToProjectId: Record<string, string>,
  jobToProjectName: Record<string, string>
): PavingLogEntry {
  const jobId = String(row.job_id ?? "");

  return {
    id: String(row.id),
    at: String(row.at),
    actor: row.actor ?? null,

    // OK: critical
    jobId,

    jobTitle: row.job_title ?? row.jobTitle ?? row.title ?? "",

    // OK: typed correctly
    action: normalizePavingLogAction(row.action),

    fromValue: row.from_value ?? null,
    toValue: row.to_value ?? null,

    // Keep source values constrained to the page-owned action union.
    source: normalizeSourceFromDb(row.source),

    // OK: NEW: used by Project filter
    projectId: jobToProjectId[jobId] ?? null,
    projectName: jobToProjectName[jobId] ?? null,
  };
}

/**
 * Loads and persists schedule change logs for the Paving and Vac boards.
 *
 * The hook keeps the in-memory list bounded so repeated local updates do not
 * grow unbounded during long sessions.
 */
export function usePavingLogs({ actor, projects, mode = "paving" }: UsePavingLogsArgs) {
  const [showLogs, setShowLogs] = useState(false);

  /**
   * NOTE: your UI currently stores a project *name*.
   * We keep this to avoid side effects.
   */
  const [logFilterProjectName, setLogFilterProjectName] = useState<string>("");

  const [items, setItems] = useState<PavingLogEntry[]>([]);

  const projectNameOptions = useMemo(() => {
    const names = projects?.map((p) => p.name).filter(Boolean) ?? [];
    return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const tableName = mode === "vac" ? "vac_change_logs" : "paving_logs";

  const pushLog = useCallback((entry: PavingLogEntry) => {
    setItems((prev) => [entry, ...prev].slice(0, LOCAL_LOG_LIMIT));
  }, []);

  const persistLog = useCallback(
    async (entry: PavingLogEntry) => {
      const jobId = entry?.jobId ? String(entry.jobId) : "";
      if (!jobId) {
        console.error(
          "[paving logs] REFUSING to insert log because entry.jobId is empty",
          entry
        );
        throw new Error("Missing jobId for log insert");
      }

      // OK: Option A: DO NOT send `id` (DB generates uuid)
      const payload: Partial<LogRow> = {
        at: entry.at,
        actor: (entry.actor ?? actor ?? null) as string | null,
        action: normalizeActionForDb(entry.action),
        from_value: entry.fromValue ?? null,
        to_value: entry.toValue ?? null,

        // keep consistent with your union + UI
        source: entry.source ?? "local",

        job_id: jobId,

        // include if your table has job_title
        job_title: entry.jobTitle ?? null,
      };

      const { error } = await supabase.from(tableName).insert(payload as any);

      if (error) {
        console.error("[paving logs] insert failed", error);
        throw error;
      }
    },
    [actor, tableName]
  );

  const loadLogs = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select("id, at, actor, action, from_value, to_value, source, job_id, job_title")
        .order("at", { ascending: false })
        .limit(REMOTE_LOG_LIMIT);

      if (error) throw error;

      const rows = (data ?? []) as any[];
      const jobIds = uniqStrings(rows.map((r) => r.job_id));

      // job_id -> project_id / project_name
      const jobToProjectId: Record<string, string> = {};
      const jobToProjectName: Record<string, string> = {};

      if (jobIds.length > 0) {
        /**
         * OK: Pull mapping from paving_jobs (and join projects for name)
         * This works with your FK: paving_jobs.project_id -> projects.id
         */
        const { data: jobRows, error: jobErr } = await supabase
          .from("paving_jobs")
          .select("id, project_id, project_name_snapshot, projects:project_id ( id, name )")
          .in("id", jobIds);

        if (jobErr) {
          console.warn("[paving logs] job->project lookup failed", jobErr);
        } else {
          for (const jr of jobRows ?? []) {
            const jId = String((jr as any).id ?? "").trim();
            if (!jId) continue;

            const pId = String((jr as any).project_id ?? "").trim();
            if (pId) jobToProjectId[jId] = pId;

            const joined = (jr as any).projects;
            const joinedName =
              (Array.isArray(joined) ? joined[0]?.name : joined?.name) ?? "";

            const snapshotName = String((jr as any).project_name_snapshot ?? "").trim();

            // Prefer joined project name, then snapshot, then projects[] passed into hook
            if (joinedName) {
              jobToProjectName[jId] = String(joinedName);
            } else if (snapshotName) {
              jobToProjectName[jId] = snapshotName;
            } else if (pId) {
              const p = projects?.find((x) => String(x.id) === pId);
              if (p?.name) jobToProjectName[jId] = p.name;
            }
          }
        }
      }

      const parsed = rows.map((r: any) =>
        toPavingLogEntry(r, jobToProjectId, jobToProjectName)
      );
      setItems(parsed);
    } catch (e) {
      console.error("[paving logs] load failed", e);
    }
  }, [tableName, projects]);

  return {
    showLogs,
    setShowLogs,
    logFilterProjectName,
    setLogFilterProjectName,
    items,
    projectNameOptions,
    pushLog,
    persistLog,
    loadLogs,
  };
}
