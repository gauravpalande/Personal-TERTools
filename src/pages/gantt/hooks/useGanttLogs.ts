// hooks/useGanttLogs.ts
import { useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ChangeLogItem } from "../../shared/components/ChangeLogsDrawer";

function safeStr(v: any) {
  return v == null ? "" : String(v);
}

function toMs(v?: string | null) {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : 0;
}

export function useGanttLogs(projectOptions: Array<{ id: string; label: string }>) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [rows, setRows] = useState<any[]>([]);

  const items: ChangeLogItem[] = useMemo(() => {
    const mapped: ChangeLogItem[] = (rows ?? []).map((r: any) => ({
      id: safeStr(r.id),
      at: r.at,
      actor: r.actor ?? null,

      project_id: r.project_id ?? null,
      project_name: r.project_name ?? null,

      title: r.title ?? r.project_name ?? r.foreman_name ?? "Gantt",
      subtitle:
        r.subtitle ??
        (() => {
          const action = safeStr(r.action).toUpperCase();
          if (action.startsWith("FOREMAN_")) return action.replace("FOREMAN_", "Foreman ");
          if (action.startsWith("TIMELINE_")) return action.replace("TIMELINE_", "Timeline ");
          return action || "Change";
        })(),
      action: r.action ?? null,
    }));

    mapped.sort((a, b) => toMs(b.at ?? null) - toMs(a.at ?? null));
    return mapped.slice(0, 300);
  }, [rows]);

  async function loadLogs() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("gantt_logs")
        .select("*")
        .order("at", { ascending: false })
        .limit(300);

      if (error) throw error;
      setRows(data ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function openLogs() {
    setIsOpen(true);
    await loadLogs();
  }

  return {
    isOpen,
    setIsOpen,
    loading,
    items,
    projectOptions,
    selectedProjectId,
    setSelectedProjectId,
    openLogs,
    loadLogs,
  };
}
