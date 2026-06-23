import { supabase } from "../../../supabaseClient";
import { getCachedResource } from "../../shared/utils/resourceCache";
import { formatEquipmentDisplayName } from "./vacFormatters";

const VAC_LOOKUP_TTL_MS = 60 * 1000;

export type VacLookupItem = {
  id: string;
  name: string;
};

export type VacEmployeeLookupItem = VacLookupItem & {
  color_hex?: string | null;
};

export async function loadVacEmployeeLookup() {
  return getCachedResource(
    "vac:lookup:employees",
    VAC_LOOKUP_TTL_MS,
    async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name, color_hex")
        .order("full_name", { ascending: true })
        .limit(50);

      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        name: row.full_name,
        color_hex: row.color_hex ?? null,
      })) as VacEmployeeLookupItem[];
    },
  );
}

export async function loadVacEquipmentLookup() {
  return getCachedResource(
    "vac:lookup:equipment",
    VAC_LOOKUP_TTL_MS,
    async () => {
      const { data, error } = await supabase
        .from("equipment")
        .select("id, eqpt_no, model, make")
        .order("eqpt_no", { ascending: true })
        .limit(50);

      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        name: formatEquipmentDisplayName(row),
      })) as VacLookupItem[];
    },
  );
}
