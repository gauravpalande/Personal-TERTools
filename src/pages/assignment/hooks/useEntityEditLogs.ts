// hooks/useEntityEditLogs.ts
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ChangeLogItem } from "../../shared/components/ChangeLogsDrawer";

type EntityType = "employee" | "equipment";

type UseEntityEditLogsArgs = {
  entityType: EntityType;
  entityId: string | null; // selected employee/equipment id from filter
  enabled: boolean; // drawer open
  limit?: number;
};

function labelForField(field: string) {
  const map: Record<string, string> = {
    full_name: "Name",
    role: "Role",
    primary_role: "Primary Role",
    phone: "Phone",
    is_available: "Availability",
    color_hex: "Color",
    eqpt_no: "Eqpt #",
    category_id: "Category",
    make: "Make",
    model: "Model",
    model_number: "Model #",
    license: "License",
    serial_number: "Serial #",
    vin: "VIN",
    engine_tier: "Engine tier",
    ein: "EIN / PERP",
    purchase_date: "Purchase date",
    purchase_price: "Purchase price",
    insured_amount: "Insured amount",
    purchased_from: "Purchased from",
    teletrac: "Teletrac",
    dashcams: "Dashcams",
    crew: "Crew",
    location: "Location",
    notes: "Notes",
  };
  return map[field] ?? field;
}

export function useEntityEditLogs({
  entityType,
  entityId,
  enabled,
  limit = 200,
}: UseEntityEditLogsArgs) {
  const [logs, setLogs] = useState<ChangeLogItem[]>([]);

  const key = useMemo(
    () => `${enabled ? "on" : "off"}:${entityType}:${entityId ?? "none"}`,
    [enabled, entityType, entityId],
  );

  useEffect(() => {
    if (!enabled || !entityId) {
      setLogs([]);
      return;
    }

    let alive = true;

    async function load() {
      const { data, error } = await supabase
        .from("change_logs")
        .select("id, created_at, actor_email, field, from_value, to_value")
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (!alive) return;

      if (error) {
        console.error("[useEntityEditLogs] load error", error);
        setLogs([]);
        return;
      }

      const items: ChangeLogItem[] = (data ?? []).map((r: any) => ({
        id: r.id,
        at: r.created_at,
        actor: r.actor_email ?? "system",
        title: `${labelForField(String(r.field ?? ""))} updated`,
        subtitle: `${r.from_value ?? "-"} -> ${r.to_value ?? "-"}`,
      }));

      setLogs(items);
    }

    void load();

    const channel = supabase
      .channel(`rt-change-logs:${entityType}:${entityId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "change_logs",
          filter: `entity_type=eq.${entityType},entity_id=eq.${entityId}`,
        },
        (payload: any) => {
          const r: any = payload.new;

          const item: ChangeLogItem = {
            id: r.id,
            at: r.created_at,
            actor: r.actor_email ?? "system",
            title: `${labelForField(String(r.field ?? ""))} updated`,
            subtitle: `${r.from_value ?? "-"} -> ${r.to_value ?? "-"}`,
          };

          setLogs((prev) => [item, ...prev].slice(0, limit));
        },
      )
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [key, enabled, entityType, entityId, limit]);

  return { editLogItems: logs };
}
