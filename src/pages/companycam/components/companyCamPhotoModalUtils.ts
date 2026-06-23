import type { EditorDocument } from "./photoEditor";

export const PHOTO_MODAL_BUCKET = "project-photos";
export const DEFAULT_EDITOR_WIDTH = 1600;
export const DEFAULT_EDITOR_HEIGHT = 900;
export const DEFAULT_ROTATION_DEGREES = 0;
export const MIN_PHOTO_ZOOM = 0.8;
export const MAX_PHOTO_ZOOM = 3;
export const PHOTO_ZOOM_STEP = 0.2;
export const EDIT_ROTATION_STEP_DEGREES = 90;

export type EditSettings = EditorDocument & {
  rotation: number;
};

export type TaskItem = {
  id: string;
  label: string;
  createdAt: string;
  createdByLabel?: string | null;
};

export type CommentItem = {
  id: string;
  text: string;
  postedAt: string;
  postedByLabel?: string | null;
};

/** Formats photo metadata dates for the modal side panel. */
export function formatPhotoModalDateTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";

  return d.toLocaleString([], {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Resolves the safest user-facing actor label without rendering raw HTML. */
export function displayActorLabel(args: {
  name?: string | null;
  email?: string | null;
}) {
  return args.name?.trim() || args.email?.trim() || "Unknown";
}

/** Loads a cross-origin image for canvas rendering. */
export function loadHtmlImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load image."));
    image.src = src;
  });
}

/** Builds a collision-resistant edit path while stripping path separators. */
export function buildEditStoragePath(
  projectId: string,
  photoKey: string,
  now = new Date(),
) {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const sourceName = photoKey.split("/").pop() || "photo";
  const safeName = sourceName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_");
  return `${projectId}/edits/${stamp}__${safeName}.png`;
}

/** Builds the exported filename shown to users when downloading an edited photo. */
export function buildEditedPhotoDownloadName(filename: string) {
  return `${filename.replace(/\.[^.]+$/, "") || "photo"}_edited.png`;
}
