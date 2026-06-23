// pages/assignment/assignmentPageHelpers.ts

export function normalizeSearch(s: string) {
  return (s ?? "").trim().toLowerCase();
}

export function employeeSearchText(emp: any) {
  const name = String(emp?.full_name ?? "").trim();
  const role = String(emp?.role ?? emp?.designation ?? emp?.primary_role ?? "")
    .trim()
    .toLowerCase();
  return `${name} ${role}`.toLowerCase();
}

export function equipmentSearchText(it: any) {
  const parts = [
    it?.full_name,
    it?.eqpt_no,
    it?.make,
    it?.model,
    it?.category_name,
    it?.designation,
    it?.vin,
    it?.serial_number,
    it?.license,
  ]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean);

  return parts.join(" ").toLowerCase();
}

export function projectSearchText(project: any) {
  const parts = [
    project?.name,
    project?.description,
    project?.location_address,
    project?.job_number,
    project?.job_no,
    project?.jobNumber,
    project?.jobNo,
    project?.number,
    project?.code,
    project?.job,
  ]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean);

  return parts.join(" ").toLowerCase();
}

export function normalizePersonName(s: string) {
  return (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Inventory rows are not always shaped the same.
 * Make sure we always derive a stable string id for equipment.
 */
export function getEquipmentId(it: any): string {
  return String(it?.id ?? it?.equipment_id ?? it?.inventory_id ?? "");
}

export function chunk<T>(arr: T[], size: number): T[][] {
  if (size <= 0) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
