import { clearCachedResource } from "../shared/utils/resourceCache";

export const ASSIGNMENT_LOOKUP_TTL_MS = 60 * 1000;
export const ASSIGNMENT_PROJECTS_CACHE_KEY = "assignment:projects:active";
export const ASSIGNMENT_PROJECT_CAPS_CACHE_KEY = "assignment:projectCaps";
export const ASSIGNMENT_EQUIPMENT_CATEGORIES_CACHE_KEY =
  "assignment:equipmentCategories";

export function clearAssignmentProjectCaches() {
  clearCachedResource(ASSIGNMENT_PROJECTS_CACHE_KEY);
  clearCachedResource(ASSIGNMENT_PROJECT_CAPS_CACHE_KEY);
}
