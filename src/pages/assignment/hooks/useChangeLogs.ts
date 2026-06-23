import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ChangeLogItem } from "../../shared/components/ChangeLogsDrawer";

type UseChangeLogsArgs = {
  entityType: "employee" | "equipment";
  entityId?: string | null;
  enabled?: boolean;
  limit?: number;
};

function fieldLabel(field: string) {
  // Friendly display names
  const map: Record<string, string> = {
    full_name: "Name",
    primary_role: "Primary Role",
    role: "Role",
    phone: "Phone",
    is_available: "Availability",
    color_hex: "Color",
    eqpt_no: "Eqpt #",
    category_id: "Category",
    make: "Make",
    model: "Model",
    vin: "VIN",
    license: "License",
    teletrac: "Teletrac",
    dashcams: "Dashcams",
    crew: "Crew",
    location: "Location",
    notes: "Notes",
  };
  return map[field] ?? field;
}

export function useChangeLogs({
  entityType,
  entityId,
  enabled = true,
  limit = 100,
}: UseChangeLogsArgs) {
  const [logs, setLogs] = useState<ChangeLogItem[]>([]);
  const [loading, setLoading] = useState(false);

  const key = useMemo(
    () => `${entityType}:${entityId ?? "none"}`,
    [entityType, entityId],
  );

  useEffect(() => {
    if (!enabled || !entityId) {
      setLogs([]);
      return;
    }

    let active = true;

    async function load() {
      setLoading(true);

      const { data, error } = await supabase
        .from("change_logs")
        .select("id, created_at, actor_email, field, from_value, to_value")
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false })
        .limit(limit);

      setLoading(false);

      if (!active) return;
      if (error) {
        console.error("[useChangeLogs] fetch error", error);
        setLogs([]);
        return;
      }

      const items: ChangeLogItem[] = (data ?? []).map((r: any) => ({
        id: r.id,
        at: r.created_at,
        actor: r.actor_email ?? "system",
        title: `${fieldLabel(String(r.field ?? "field"))} updated`,
        subtitle: `${r.from_value ?? "-"} -> ${r.to_value ?? "-"}`,
      }));

      setLogs(items);
    }

    load();

    // Realtime subscription for new log entries
    const channel = supabase
      .channel(`change_logs:${entityType}:${entityId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "change_logs",
          filter: `entity_type=eq.${entityType},entity_id=eq.${entityId}`,
        },
        (payload) => {
          const r: any = payload.new;
          const item: ChangeLogItem = {
            id: r.id,
            at: r.created_at,
            actor: r.actor_email ?? "system",
            title: `${fieldLabel(String(r.field ?? "field"))} updated`,
            subtitle: `${r.from_value ?? "-"} -> ${r.to_value ?? "-"}`,
          };

          setLogs((prev) => [item, ...prev].slice(0, limit));
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [key, enabled, entityType, entityId, limit]);

  return { logs, loading };
}
