import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../../supabaseClient";
import type { Equipment } from "../equipmentTypes";

type UseEquipmentResult = {
  equipment: Equipment[];
  loading: boolean;
  error: string | null;
  reload: () => void;
};

export function useEquipment(): UseEquipmentResult {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error } = await supabase
      .from("v_equipment_with_project")
      .select(
        `
        id,
        category_id,
        category_name,
        eqpt_no,
        sage_no,
        year,
        make,
        model,
        model_number,
        license,
        serial_number,
        vin,
        ein,
        engine_tier,
        purchase_date,
        purchase_price,
        insured_amount,
        purchased_from,
        teletrac,
        dashcams,
        crew,
        location,
        notes,
        project_id,
        project_name,
        project_capacity,
        project_description
      `
      )
      .order("eqpt_no", { ascending: true });

    if (error) {
      console.error("[equipment] load error", error);
      setError(error.message);
      setLoading(false);
      return;
    }

    setEquipment((data ?? []) as Equipment[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await load();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  return { equipment, loading, error, reload: load };
}
