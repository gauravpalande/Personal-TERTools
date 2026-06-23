import { COMPANY_CAM_BUCKET } from "./signedUrlCache";
import type { PhotoMenuAction, BulkToolbarActionKey } from "./projectPhotoTypes";

export const PROJECT_PHOTO_BUCKET = COMPANY_CAM_BUCKET;
export const INITIAL_MEDIA_VISIBLE_COUNT = 20;
export const MEDIA_PAGE_SIZE = 20;
export const STORAGE_LIST_LIMIT = 1000;
export const MAX_SAFE_FILENAME_LENGTH = 120;
export const PHOTO_ACTION_MENU_WIDTH_PX = 208;
export const PHOTO_ACTION_MENU_GAP_PX = 8;
export const PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX = 8;
export const PHOTO_ACTION_MENU_ESTIMATED_HEIGHT_PX = 280;
export const GEOLOCATION_TIMEOUT_MS = 8000;
export const GEOLOCATION_MAXIMUM_AGE_MS = 60_000;

export const PHOTO_MENU_ACTIONS: PhotoMenuAction[] = [
  { key: "download", label: "Download" },
  { key: "duplicate", label: "Duplicate" },
  { key: "set-cover", label: "Set as Cover Photo" },
  { key: "share", label: "Share" },
  { key: "tag", label: "Tag" },
  { key: "trash", label: "Move to Trash", danger: true },
];

export const BULK_PLACEHOLDER_ACTIONS: Array<{
  key: Exclude<BulkToolbarActionKey, PhotoMenuAction["key"]>;
  label: string;
}> = [
  { key: "pages", label: "Pages" },
  { key: "reports", label: "Reports" },
  { key: "create-before-after", label: "Create Before & After" },
];
