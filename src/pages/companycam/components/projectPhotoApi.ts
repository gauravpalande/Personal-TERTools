import * as exifr from "exifr";
import { supabase } from "../../../supabaseClient";
import {
  COMPANY_CAM_CACHE_CONTROL,
  getCompanyCamSignedUrl,
  getCompanyCamSignedUrls,
} from "./signedUrlCache";
import {
  GEOLOCATION_MAXIMUM_AGE_MS,
  GEOLOCATION_TIMEOUT_MS,
  PROJECT_PHOTO_BUCKET,
  STORAGE_LIST_LIMIT,
} from "./projectPhotoConstants";
import { assertProjectScopedStoragePath } from "./projectPhotoSecurity";
import type { MediaItem, ProjectPhotoRow, SectionKey, StorageItem } from "./projectPhotoTypes";
import { formatGpsLabel, mediaKindFromItemName } from "./projectPhotoUtils";

export async function listSectionFiles(projectId: string, section: SectionKey) {
  const folder = `${projectId}/${section}`;

  const { data, error } = await supabase.storage
    .from(PROJECT_PHOTO_BUCKET)
    .list(folder, {
      limit: STORAGE_LIST_LIMIT,
      sortBy: { column: "name", order: "desc" },
    });

  if (error) throw error;
  return (data ?? []) as StorageItem[];
}

export async function deleteStorageFile(projectId: string, storagePath: string) {
  const scopedPath = assertProjectScopedStoragePath(projectId, storagePath);
  const { error } = await supabase.storage
    .from(PROJECT_PHOTO_BUCKET)
    .remove([scopedPath]);

  if (error) throw error;
}

export async function duplicateStorageFile(args: {
  projectId: string;
  sourcePath: string;
  destinationPath: string;
  contentType?: string | null;
}) {
  const sourcePath = assertProjectScopedStoragePath(args.projectId, args.sourcePath);
  const destinationPath = assertProjectScopedStoragePath(args.projectId, args.destinationPath);
  const { data, error } = await supabase.storage
    .from(PROJECT_PHOTO_BUCKET)
    .download(sourcePath);

  if (error) throw error;

  const { error: uploadError } = await supabase.storage
    .from(PROJECT_PHOTO_BUCKET)
    .upload(destinationPath, data, {
      upsert: false,
      contentType: args.contentType || data.type || undefined,
      cacheControl: COMPANY_CAM_CACHE_CONTROL,
    });

  if (uploadError) throw uploadError;
}

export function createSignedUrl(projectId: string, path: string) {
  return getCompanyCamSignedUrl(assertProjectScopedStoragePath(projectId, path));
}

export function createSignedUrls(projectId: string, paths: string[]) {
  return getCompanyCamSignedUrls(
    paths.map((path) => assertProjectScopedStoragePath(projectId, path)),
  );
}

export async function readImageLocationLabelFromExif(
  file: File,
): Promise<string | null> {
  try {
    const gps = await exifr.gps(file);

    if (
      !gps ||
      typeof gps.latitude !== "number" ||
      typeof gps.longitude !== "number"
    ) {
      return null;
    }

    return formatGpsLabel(gps.latitude, gps.longitude);
  } catch (err) {
    console.warn("[CompanyCam] Could not read EXIF GPS", err);
    return null;
  }
}

export async function readImageLocationLabelFromBrowser(): Promise<string | null> {
  try {
    if (
      typeof window === "undefined" ||
      !("geolocation" in navigator) ||
      !window.isSecureContext
    ) {
      return null;
    }

    const position = await new Promise<GeolocationPosition>(
      (resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: GEOLOCATION_TIMEOUT_MS,
          maximumAge: GEOLOCATION_MAXIMUM_AGE_MS,
        });
      },
    );

    return formatGpsLabel(position.coords.latitude, position.coords.longitude);
  } catch (err) {
    console.warn("[CompanyCam] Browser geolocation unavailable", err);
    return null;
  }
}

/** Resolves location from EXIF first, then secure browser geolocation as a fallback. */
export async function resolveImageLocationLabel(file: File): Promise<string | null> {
  const exifLabel = await readImageLocationLabelFromExif(file);
  if (exifLabel) return exifLabel;

  return readImageLocationLabelFromBrowser();
}

export async function loadCoverPreference(projectId: string) {
  const { data, error } = await supabase
    .from("project_photo_covers")
    .select("project_id, storage_bucket, storage_path, section, updated_at")
    .eq("project_id", projectId)
    .maybeSingle();

  if (error) throw error;
  return data as {
    project_id: string;
    storage_bucket: string;
    storage_path: string;
    section: SectionKey;
    updated_at: string;
  } | null;
}

export async function saveCoverPreference(args: {
  projectId: string;
  storagePath: string;
  section: SectionKey;
  actorId?: string | null;
  actorEmail?: string | null;
}) {
  const { error } = await supabase.from("project_photo_covers").upsert(
    {
      project_id: args.projectId,
      storage_bucket: PROJECT_PHOTO_BUCKET,
      storage_path: args.storagePath,
      section: args.section,
      updated_at: new Date().toISOString(),
      updated_by: args.actorId ?? null,
      updated_by_email: args.actorEmail ?? null,
    },
    { onConflict: "project_id" },
  );

  if (error) throw error;
}

export async function clearCoverPreference(projectId: string) {
  const { error } = await supabase
    .from("project_photo_covers")
    .delete()
    .eq("project_id", projectId);

  if (error) throw error;
}

export async function loadPhotoMetadata(projectId: string, section: SectionKey) {
  const { data, error } = await supabase
    .from("project_photos")
    .select(
      `
      id,
      project_id,
      storage_bucket,
      storage_path,
      original_filename,
      mime_type,
      size_bytes,
      created_at,
      created_by,
      created_by_email,
      created_by_name,
      section,
      taken_at,
      location_label
    `,
    )
    .eq("project_id", projectId)
    .eq("section", section)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ProjectPhotoRow[];
}

export async function insertPhotoMetadata(args: {
  projectId: string;
  section: SectionKey;
  storagePath: string;
  file: File;
  actorId?: string | null;
  actorEmail?: string | null;
}) {
  const mediaKind = mediaKindFromItemName(args.file.name);
  const locationLabel =
    mediaKind === "image" ? await resolveImageLocationLabel(args.file) : null;

  const { error } = await supabase.from("project_photos").insert({
    project_id: args.projectId,
    storage_bucket: PROJECT_PHOTO_BUCKET,
    storage_path: args.storagePath,
    original_filename: args.file.name,
    mime_type: args.file.type || null,
    size_bytes: args.file.size ?? null,
    created_by: args.actorId ?? null,
    created_by_email: args.actorEmail ?? null,
    created_by_name: null,
    section: args.section,
    taken_at: null,
    location_label: locationLabel,
  });

  if (error) throw error;
}

export async function insertPhotoMetadataFromExisting(args: {
  projectId: string;
  section: SectionKey;
  storagePath: string;
  createdAt: string;
  source: MediaItem;
}) {
  const { error } = await supabase.from("project_photos").insert({
    project_id: args.projectId,
    storage_bucket: PROJECT_PHOTO_BUCKET,
    storage_path: args.storagePath,
    original_filename: args.source.originalFilename ?? args.source.name,
    mime_type: args.source.mimeType ?? null,
    size_bytes: args.source.sizeBytes ?? null,
    created_at: args.createdAt,
    created_by: args.source.createdById ?? null,
    created_by_email: args.source.uploaderEmail ?? null,
    created_by_name: args.source.uploaderName ?? null,
    section: args.section,
    taken_at: args.source.takenAt ?? null,
    location_label: args.source.locationLabel ?? null,
  });

  if (error) throw error;
}

export async function deletePhotoMetadata(storagePath: string) {
  const { error } = await supabase
    .from("project_photos")
    .delete()
    .eq("storage_path", storagePath);

  if (error) throw error;
}
