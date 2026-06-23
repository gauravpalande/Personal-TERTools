import type { ActivePage } from "../home/components/Sidebar";

const LIMITED_PAVING_EMAILS = new Set([
  "paving@teroberts.com",
  "bigserg1188@gmail.com",
]);

export function normalizeAccessEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase();
}

export function isLimitedPavingUser(email: string | null | undefined) {
  return LIMITED_PAVING_EMAILS.has(normalizeAccessEmail(email));
}

const PROJECT_GANTT_AD_EMAILS = new Set(["pa@teroberts.com"]);

export function isProjectGanttAdUser(email: string | null | undefined) {
  return PROJECT_GANTT_AD_EMAILS.has(normalizeAccessEmail(email));
}

export function canAccessAppPage(
  page: ActivePage,
  email: string | null | undefined,
) {
  if (!isLimitedPavingUser(email)) return true;
  return page === "home" || page === "paving_schedule";
}
