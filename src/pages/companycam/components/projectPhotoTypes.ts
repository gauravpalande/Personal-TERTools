import type { ProjectCoverResolved } from "../../companycam/types";

export type SectionKey = "dailies" | "project";

export type ProjectPhotoSectionProps = {
  projectId: string;
  projectName: string;
  projectSubtitle?: string;
  projectLocationAddress?: string | null;
  actorEmail: string | null;
  actorId?: string | null;
  onCoverResolved?: (cover: ProjectCoverResolved) => void;
  onMediaChanged?: () => void;
};

export type StorageItem = {
  name: string;
  id?: string;
  updated_at?: string;
  created_at?: string;
  last_accessed_at?: string;
  metadata?: unknown;
};

export type MediaKind = "image" | "pdf" | "other";

export type MediaItem = {
  key: string;
  name: string;
  section: SectionKey;
  kind: MediaKind;
  url: string;
  createdAt?: string;
  originalFilename?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdById?: string | null;
  locationLabel?: string | null;
  takenAt?: string | null;
  uploaderName?: string | null;
  uploaderEmail?: string | null;
  uploaderLabel: string;
};

export type PhotoMenuAction = {
  key: "download" | "duplicate" | "set-cover" | "share" | "tag" | "trash";
  label: string;
  danger?: boolean;
};

export type BulkToolbarActionKey =
  | PhotoMenuAction["key"]
  | "pages"
  | "reports"
  | "create-before-after";

export type ProjectPhotoRow = {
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
  section: SectionKey | null;
  taken_at: string | null;
  location_label: string | null;
};
