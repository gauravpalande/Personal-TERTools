import { supabase } from "../../../supabaseClient";
import {
  sanitizeProjectPhotoCommentText,
  sanitizeProjectPhotoDescription,
  sanitizeProjectPhotoTaskText,
} from "./projectPhotoSecurity";

export type PersistedSectionKey = "dailies" | "project";
export type PersistedMediaKind = "image" | "pdf" | "other";

export type ProjectPhotoAssetRecord = {
  id: string;
  storage_path: string;
  description: string | null;
};

export type ProjectPhotoTaskRecord = {
  id: string;
  task_text: string;
  created_at: string;
  created_by_name: string | null;
  created_by_email: string | null;
};

export type ProjectPhotoCommentRecord = {
  id: string;
  comment_text: string;
  created_at: string;
  created_by_name: string | null;
  created_by_email: string | null;
};

export type ProjectPhotoEditRecord = {
  id: string;
  version_no: number;
  edit_json: Record<string, unknown>;
  rendered_storage_path: string | null;
  created_at: string;
};

export async function ensureProjectPhotoAsset(args: {
  projectId: string;
  section: PersistedSectionKey;
  storagePath: string;
  originalFilename: string;
  mediaKind: PersistedMediaKind;
  uploaderId?: string | null;
  uploaderEmail?: string | null;
  uploaderName?: string | null;
  description?: string | null;
  locationText?: string | null;
  takenAt?: string | null;
  createdAt?: string | null;
}) {
  const payload: Record<string, unknown> = {
    project_id: args.projectId,
    section: args.section,
    storage_path: args.storagePath,
    original_filename: args.originalFilename,
    media_kind: args.mediaKind,
    uploaded_by_user_id: args.uploaderId ?? null,
    uploaded_by_email: args.uploaderEmail ?? null,
    uploaded_by_name: args.uploaderName ?? null,
    location_text: args.locationText ?? null,
    taken_at: args.takenAt ?? null,
    updated_at: new Date().toISOString(),
    is_deleted: false,
  };

  if (typeof args.description !== "undefined") {
    payload.description = args.description;
  }

  if (args.createdAt) {
    payload.created_at = args.createdAt;
  }

  const { data, error } = await supabase
    .from("project_photo_assets")
    .upsert(payload, { onConflict: "storage_path" })
    .select("id, storage_path, description")
    .single();

  if (error) throw error;
  return data as ProjectPhotoAssetRecord;
}

export async function getProjectPhotoAssetByStoragePath(storagePath: string) {
  const { data, error } = await supabase
    .from("project_photo_assets")
    .select("id, storage_path, description")
    .eq("storage_path", storagePath)
    .maybeSingle();

  if (error) throw error;
  return (data as ProjectPhotoAssetRecord | null) ?? null;
}

export async function updateProjectPhotoDescription(
  assetId: string,
  description: string,
) {
  const nextDescription = sanitizeProjectPhotoDescription(description);
  const { error } = await supabase
    .from("project_photo_assets")
    .update({
      description: nextDescription,
      updated_at: new Date().toISOString(),
    })
    .eq("id", assetId);

  if (error) throw error;
}

export async function listProjectPhotoTasks(assetId: string) {
  const { data, error } = await supabase
    .from("project_photo_tasks")
    .select("id, task_text, created_at, created_by_name, created_by_email")
    .eq("asset_id", assetId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as ProjectPhotoTaskRecord[];
}

export async function createProjectPhotoTask(args: {
  assetId: string;
  taskText: string;
  actorId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
}) {
  const taskText = sanitizeProjectPhotoTaskText(args.taskText);
  const { data, error } = await supabase
    .from("project_photo_tasks")
    .insert({
      asset_id: args.assetId,
      task_text: taskText,
      created_by_user_id: args.actorId ?? null,
      created_by_email: args.actorEmail ?? null,
      created_by_name: args.actorName ?? null,
      updated_at: new Date().toISOString(),
    })
    .select("id, task_text, created_at, created_by_name, created_by_email")
    .single();

  if (error) throw error;
  return data as ProjectPhotoTaskRecord;
}

export async function insertProjectPhotoTasks(args: {
  assetId: string;
  tasks: Array<{
    taskText: string;
    actorId?: string | null;
    actorEmail?: string | null;
    actorName?: string | null;
  }>;
}) {
  if (args.tasks.length === 0) return;

  const { error } = await supabase.from("project_photo_tasks").insert(
    args.tasks.map((task) => ({
      asset_id: args.assetId,
      task_text: sanitizeProjectPhotoTaskText(task.taskText),
      created_by_user_id: task.actorId ?? null,
      created_by_email: task.actorEmail ?? null,
      created_by_name: task.actorName ?? null,
      updated_at: new Date().toISOString(),
    })),
  );

  if (error) throw error;
}

export async function deleteProjectPhotoTask(taskId: string) {
  const { error } = await supabase
    .from("project_photo_tasks")
    .delete()
    .eq("id", taskId);

  if (error) throw error;
}

export async function listProjectPhotoComments(assetId: string) {
  const { data, error } = await supabase
    .from("project_photo_comments")
    .select("id, comment_text, created_at, created_by_name, created_by_email")
    .eq("asset_id", assetId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as ProjectPhotoCommentRecord[];
}

export async function createProjectPhotoComment(args: {
  assetId: string;
  commentText: string;
  actorId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
}) {
  const commentText = sanitizeProjectPhotoCommentText(args.commentText);
  const { data, error } = await supabase
    .from("project_photo_comments")
    .insert({
      asset_id: args.assetId,
      comment_text: commentText,
      created_by_user_id: args.actorId ?? null,
      created_by_email: args.actorEmail ?? null,
      created_by_name: args.actorName ?? null,
      updated_at: new Date().toISOString(),
    })
    .select("id, comment_text, created_at, created_by_name, created_by_email")
    .single();

  if (error) throw error;
  return data as ProjectPhotoCommentRecord;
}

export async function insertProjectPhotoComments(args: {
  assetId: string;
  comments: Array<{
    commentText: string;
    actorId?: string | null;
    actorEmail?: string | null;
    actorName?: string | null;
  }>;
}) {
  if (args.comments.length === 0) return;

  const { error } = await supabase.from("project_photo_comments").insert(
    args.comments.map((comment) => ({
      asset_id: args.assetId,
      comment_text: sanitizeProjectPhotoCommentText(comment.commentText),
      created_by_user_id: comment.actorId ?? null,
      created_by_email: comment.actorEmail ?? null,
      created_by_name: comment.actorName ?? null,
      updated_at: new Date().toISOString(),
    })),
  );

  if (error) throw error;
}

export async function getLatestProjectPhotoEdit(assetId: string) {
  const { data, error } = await supabase
    .from("project_photo_edits")
    .select("id, version_no, edit_json, rendered_storage_path, created_at")
    .eq("asset_id", assetId)
    .order("version_no", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return (data as ProjectPhotoEditRecord | null) ?? null;
}

export async function createProjectPhotoEdit(args: {
  assetId: string;
  versionNo: number;
  editJson: Record<string, unknown>;
  renderedStoragePath?: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
}) {
  const { data, error } = await supabase
    .from("project_photo_edits")
    .insert({
      asset_id: args.assetId,
      version_no: args.versionNo,
      edit_json: args.editJson,
      rendered_storage_path: args.renderedStoragePath ?? null,
      created_by_user_id: args.actorId ?? null,
      created_by_email: args.actorEmail ?? null,
      created_by_name: args.actorName ?? null,
    })
    .select("id, version_no, edit_json, rendered_storage_path, created_at")
    .single();

  if (error) throw error;
  return data as ProjectPhotoEditRecord;
}
