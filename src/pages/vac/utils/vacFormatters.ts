// pages/vac/utils/vacFormatters.ts

// Equipment display: {eqpt_no} - {model} - {make}
export function formatEquipmentDisplayName(eq: any): string {
  const no = String(eq?.eqpt_no ?? "").trim();
  const model = String(eq?.model ?? "").trim();
  const make = String(eq?.make ?? "").trim();

  const parts = [no, model, make].filter(Boolean);
  if (parts.length > 0) return parts.join(" - ");

  return eq?.id ? String(eq.id) : "Equipment";
}
