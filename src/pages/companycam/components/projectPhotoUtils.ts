import type { PersistedMediaKind } from "./photoPersistence";
import type { MediaItem, SectionKey } from "./projectPhotoTypes";

const MAX_SAFE_FILENAME_LENGTH = 120;
const DEFAULT_SAFE_FILENAME = "file";

export type UploadDateGroup = {
  key: string;
  label: string;
  items: MediaItem[];
  sortValue: number;
};

/** Classifies filenames without trusting user-controlled MIME metadata. */
export function isLikelyPdf(name: string) {
  return name.toLowerCase().endsWith(".pdf");
}

/** Returns true for image extensions the browser can usually preview. */
export function isLikelyImage(name: string) {
  return /\.(png|jpg|jpeg|gif|webp|bmp|tiff|svg)$/i.test(name);
}

/** Converts a stored filename into the persistence layer's media kind union. */
export function mediaKindFromItemName(name: string): PersistedMediaKind {
  if (isLikelyImage(name)) return "image";
  if (isLikelyPdf(name)) return "pdf";
  return "other";
}

/** Removes path-like and shell-sensitive characters while preserving readable names. */
export function safeFilename(name: string) {
  const safe = name
    .replace(/[^\w.\-()+\s]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, MAX_SAFE_FILENAME_LENGTH);

  return safe.replace(/[_\s.]+/g, "") ? safe : DEFAULT_SAFE_FILENAME;
}

/** Builds a unique storage path scoped by project and page section. */
export function buildProjectPhotoPath(
  projectId: string,
  section: SectionKey,
  fileName: string,
  now = new Date(),
) {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return `${projectId}/${section}/${stamp}__${safeFilename(fileName)}`;
}

export function formatGpsLabel(latitude: number, longitude: number) {
  return `Lat ${latitude.toFixed(6)}, Lng ${longitude.toFixed(6)}`;
}

export function looksLikeGpsLabel(value?: string | null) {
  const text = (value ?? "").trim();
  if (!text) return false;
  return /^Lat\s+-?\d+(\.\d+)?,\s*Lng\s+-?\d+(\.\d+)?$/i.test(text);
}

/** Chooses the most useful location text while avoiding generic GPS when an address exists. */
export function getPhotoLocationTooltip(args: {
  photoLocationLabel?: string | null;
  projectLocationAddress?: string | null;
}) {
  const photoLocation = args.photoLocationLabel?.trim() ?? "";
  if (photoLocation && !looksLikeGpsLabel(photoLocation)) {
    return photoLocation;
  }

  const projectAddress = args.projectLocationAddress?.trim() ?? "";
  if (projectAddress) return projectAddress;
  if (photoLocation) return photoLocation;
  return "Image location unavailable";
}

export function formatCaptionDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";

  return d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function initialsFromLabel(label?: string | null) {
  const value = (label ?? "").trim();
  if (!value) return "?";

  const parts = value
    .split(/[\s@._-]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function formatGroupDateLabel(value?: string | null) {
  if (!value) return "Unknown date";

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Unknown date";

  return d.toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function toGroupDateKey(value?: string | null) {
  if (!value) return "unknown-date";

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "unknown-date";

  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/** Groups visible media in one pass and sorts within each day newest-first. */
export function groupItemsByUploadDate(items: MediaItem[]): UploadDateGroup[] {
  const groups = new Map<string, UploadDateGroup>();

  for (const item of items) {
    const key = toGroupDateKey(item.createdAt);
    const label = formatGroupDateLabel(item.createdAt);
    const timestamp = item.createdAt ? new Date(item.createdAt).getTime() : NaN;
    const sortValue = Number.isNaN(timestamp) ? 0 : timestamp;

    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      existing.sortValue = Math.max(existing.sortValue, sortValue);
    } else {
      groups.set(key, {
        key,
        label,
        items: [item],
        sortValue,
      });
    }
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) =>
        String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
      ),
    }))
    .sort((a, b) => b.sortValue - a.sortValue);
}

export function getUploaderLabel(args: {
  name?: string | null;
  email?: string | null;
}) {
  const trimmedName = args.name?.trim();
  if (trimmedName) return trimmedName;

  const trimmedEmail = args.email?.trim();
  if (trimmedEmail) return trimmedEmail;

  return "Unknown";
}

export function formatCaptionDateTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";

  return d.toLocaleString([], {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
  });
}
