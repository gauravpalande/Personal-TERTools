export type CompanyCamSection = "dailies" | "project";

/** Persisted project media row for CompanyCam-style uploads. */
export interface ProjectPhoto {
  id: string;
  project_id: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
  created_by: string | null;
  created_by_email: string | null;
  created_by_name: string | null;
}

/** Project photo enriched with a short-lived signed URL for rendering. */
export type ProjectPhotoWithUrl = ProjectPhoto & {
  signedUrl: string | null;
  uploaderLabel: string;
};

/** Image or project item opened by the CompanyCam lightbox. */
export interface CompanyCamLightboxItem {
  key: string;
  name: string;
  section: CompanyCamSection;
  signedUrl: string | null;
  created_at?: string;
  location_label?: string | null;
  uploaderId?: string | null;
  uploaderName?: string | null;
  uploaderEmail?: string | null;
  uploaderLabel: string;
}

/** Saved cover choice for a project. */
export interface ProjectCoverPreference {
  project_id: string;
  storage_bucket: string;
  storage_path: string;
  section: CompanyCamSection;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
}

/** Cover URL resolution result used by the home and CompanyCam surfaces. */
export interface ProjectCoverResolved {
  projectId: string;
  storagePath: string | null;
  signedUrl: string | null;
  source: "explicit" | "latest-image" | "placeholder";
}
