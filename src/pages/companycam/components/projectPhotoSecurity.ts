import type { SectionKey } from "./projectPhotoTypes";

const COMPANY_CAM_TEXT_CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const COMPANY_CAM_PATH_CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;
const COMPANY_CAM_MAX_DESCRIPTION_LENGTH = 2_000;
const COMPANY_CAM_MAX_COMMENT_LENGTH = 2_000;
const COMPANY_CAM_MAX_TASK_LENGTH = 300;

function normalizeProjectPhotoText(value: string, maxLength: number) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(COMPANY_CAM_TEXT_CONTROL_CHARS, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Normalizes free-form photo descriptions before persistence.
 */
export function sanitizeProjectPhotoDescription(value: string) {
  return normalizeProjectPhotoText(value, COMPANY_CAM_MAX_DESCRIPTION_LENGTH);
}

/**
 * Normalizes task labels before persistence and rendering.
 */
export function sanitizeProjectPhotoTaskText(value: string) {
  return normalizeProjectPhotoText(value, COMPANY_CAM_MAX_TASK_LENGTH);
}

/**
 * Normalizes comment text before persistence and rendering.
 */
export function sanitizeProjectPhotoCommentText(value: string) {
  return normalizeProjectPhotoText(value, COMPANY_CAM_MAX_COMMENT_LENGTH);
}

/**
 * Ensures storage paths stay scoped to the active project and known folders.
 */
export function assertProjectScopedStoragePath(
  projectId: string,
  storagePath: string,
  options?: {
    allowedSections?: readonly SectionKey[];
    allowEdits?: boolean;
  },
) {
  const normalizedProjectId = projectId.trim();
  const normalizedPath = storagePath
    .replace(/\\/g, "/")
    .replace(COMPANY_CAM_PATH_CONTROL_CHARS, "")
    .trim();

  if (!normalizedProjectId || !normalizedPath) {
    throw new Error("Invalid storage path.");
  }

  if (
    normalizedPath.includes("../") ||
    normalizedPath.includes("/..") ||
    normalizedPath.startsWith("..")
  ) {
    throw new Error("Storage path traversal is not allowed.");
  }

  const expectedPrefix = `${normalizedProjectId}/`;
  if (!normalizedPath.startsWith(expectedPrefix)) {
    throw new Error("Storage path is outside the active project.");
  }

  const [, scope] = normalizedPath.split("/", 3);
  const allowedSections = options?.allowedSections ?? ["dailies", "project"];
  if (scope === "edits") {
    if (!options?.allowEdits) {
      throw new Error("Storage path is not allowed for this action.");
    }
    return normalizedPath;
  }

  if (!allowedSections.includes(scope as SectionKey)) {
    throw new Error("Storage path section is not allowed.");
  }

  return normalizedPath;
}
