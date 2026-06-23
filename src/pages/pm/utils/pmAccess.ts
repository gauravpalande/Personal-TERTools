// pages/pm/utils/pmAccess.ts

export function normalizeEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase();
}

export const PM_ADMIN_EMAILS = new Set<string>([
  "jsolorio@teroberts.com",
  "troberts@teroberts.com",
  "jroberts@teroberts.com",
]);

export const PM_SELF_ONLY_EMAILS = new Set<string>([
  "agutierrez@teroberts.com", // Adryan Gutierrez
  "pa@teroberts.com",         // Dominick Sandoval
  "pc2@teroberts.com",        // Erik Strand
  "pe@teroberts.com",         // Inderpal Singh
  "bids@teroberts.com",       // Shaylee Barsness
]);

export function isPmAdminEmail(email: string | null | undefined) {
  const e = normalizeEmail(email);
  return !!e && PM_ADMIN_EMAILS.has(e);
}

export function isPmSelfOnlyEmail(email: string | null | undefined) {
  const e = normalizeEmail(email);
  return !!e && PM_SELF_ONLY_EMAILS.has(e);
}

export function canAccessProjectManagement(email: string | null | undefined) {
  const e = normalizeEmail(email);
  if (!e) return false;
  return PM_ADMIN_EMAILS.has(e) || PM_SELF_ONLY_EMAILS.has(e);
}

export function pmScope(email: string | null | undefined): "admin" | "self" | "none" {
  const e = normalizeEmail(email);
  if (!e) return "none";
  if (PM_ADMIN_EMAILS.has(e)) return "admin";
  if (PM_SELF_ONLY_EMAILS.has(e)) return "self";
  return "none";
}
