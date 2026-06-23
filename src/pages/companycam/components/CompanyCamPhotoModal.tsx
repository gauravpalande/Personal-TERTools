import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CompanyCamLightboxItem } from "../../companycam/types";
import { supabase } from "../../../supabaseClient";
import { cryptoRandomId } from "../../shared/utils/id";
import {
  COMPANY_CAM_CACHE_CONTROL,
  getCompanyCamSignedUrl,
} from "./signedUrlCache";
import {
  createProjectPhotoComment,
  createProjectPhotoEdit,
  createProjectPhotoTask,
  deleteProjectPhotoTask,
  ensureProjectPhotoAsset,
  getLatestProjectPhotoEdit,
  listProjectPhotoComments,
  listProjectPhotoTasks,
  updateProjectPhotoDescription,
} from "./photoPersistence";
import {
  sanitizeProjectPhotoCommentText,
  sanitizeProjectPhotoDescription,
  sanitizeProjectPhotoTaskText,
} from "./projectPhotoSecurity";
import { PhotoCanvasEditor } from "./PhotoCanvasEditor";
import { CompanyCamPhotoSidebar } from "./CompanyCamPhotoSidebar";
import {
  createDefaultEditorDocument,
  renderEditorDocumentToBlob,
  sanitizeEditorDocument,
} from "./photoEditor";
import { CompanyCamPhotoModalStage } from "./CompanyCamPhotoModalStage";
import { CompanyCamPhotoModalToolbar } from "./CompanyCamPhotoModalToolbar";
import {
  DEFAULT_EDITOR_HEIGHT,
  DEFAULT_EDITOR_WIDTH,
  DEFAULT_ROTATION_DEGREES,
  MAX_PHOTO_ZOOM,
  MIN_PHOTO_ZOOM,
  PHOTO_MODAL_BUCKET,
  PHOTO_ZOOM_STEP,
  buildEditStoragePath,
  buildEditedPhotoDownloadName,
  displayActorLabel,
  loadHtmlImage,
  type CommentItem,
  type EditSettings,
  type TaskItem,
} from "./companyCamPhotoModalUtils";
import { downloadMediaFile } from "./projectPhotoDownload";

type Props = {
  open: boolean;
  onClose: () => void;
  items: CompanyCamLightboxItem[];
  startIndex: number;
  projectId: string;
  projectTitle?: string;
  projectSubtitle?: string;
  actorId?: string | null;
  actorEmail?: string | null;
  onDelete?: (item: CompanyCamLightboxItem) => void | Promise<void>;
  onDownload?: (item: CompanyCamLightboxItem) => void | Promise<void>;
};

export function CompanyCamPhotoModal({
  open,
  onClose,
  items,
  startIndex,
  projectId,
  projectTitle,
  projectSubtitle,
  actorId,
  actorEmail,
  onDelete,
  onDownload,
}: Props) {
  const [idx, setIdx] = useState(startIndex);
  const [zoom, setZoom] = useState(1);
  const [isDescriptionEditing, setIsDescriptionEditing] = useState(false);
  const [draftDescription, setDraftDescription] = useState("");
  const [descriptionByKey, setDescriptionByKey] = useState<Record<string, string>>(
    {},
  );
  const [assetIdByKey, setAssetIdByKey] = useState<Record<string, string>>({});
  const [taskDraft, setTaskDraft] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const [tasksByKey, setTasksByKey] = useState<Record<string, TaskItem[]>>({});
  const [commentsByKey, setCommentsByKey] = useState<Record<string, CommentItem[]>>(
    {},
  );
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [loadErrorByKey, setLoadErrorByKey] = useState<Record<string, string>>({});
  const [savingDescription, setSavingDescription] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedEditSettingsByKey, setSavedEditSettingsByKey] = useState<
    Record<string, EditSettings>
  >({});
  const [draftEditSettings, setDraftEditSettings] = useState<EditSettings>({
    ...createDefaultEditorDocument(DEFAULT_EDITOR_WIDTH, DEFAULT_EDITOR_HEIGHT),
    rotation: DEFAULT_ROTATION_DEGREES,
  });
  const [renderedUrlByKey, setRenderedUrlByKey] = useState<Record<string, string>>({});
  const [originalUrlByKey, setOriginalUrlByKey] = useState<Record<string, string>>({});
  const [editVersionByKey, setEditVersionByKey] = useState<Record<string, number>>({});
  const [sourceImageByKey, setSourceImageByKey] = useState<
    Record<string, HTMLImageElement>
  >({});
  const [isEditMode, setIsEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const imagePaneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setIdx(startIndex);
      setZoom(1);
    }
  }, [open, startIndex]);

  const cur = useMemo(() => items[idx], [items, idx]);
  const currentAssetId = cur ? assetIdByKey[cur.key] ?? null : null;
  const currentTasks = cur ? tasksByKey[cur.key] ?? [] : [];
  const currentComments = cur ? commentsByKey[cur.key] ?? [] : [];
  const currentDescription = cur ? descriptionByKey[cur.key] ?? "" : "";
  const currentLoadError = cur ? loadErrorByKey[cur.key] ?? "" : "";
  const isCurrentLoading = !!cur && loadingKey === cur.key;
  const currentSavedEditSettings = cur
    ? savedEditSettingsByKey[cur.key] ?? {
        ...createDefaultEditorDocument(DEFAULT_EDITOR_WIDTH, DEFAULT_EDITOR_HEIGHT),
        rotation: DEFAULT_ROTATION_DEGREES,
      }
    : {
        ...createDefaultEditorDocument(DEFAULT_EDITOR_WIDTH, DEFAULT_EDITOR_HEIGHT),
        rotation: DEFAULT_ROTATION_DEGREES,
      };
  const currentDisplayUrl = cur
    ? renderedUrlByKey[cur.key] ?? originalUrlByKey[cur.key] ?? cur.signedUrl
    : null;
  const currentSourceImage = cur ? sourceImageByKey[cur.key] ?? null : null;
  const currentImageRenderUrl = cur
    ? isEditMode
      ? originalUrlByKey[cur.key] ?? cur.signedUrl
      : currentDisplayUrl
    : null;

  useEffect(() => {
    if (!cur) return;
    setDraftDescription(descriptionByKey[cur.key] ?? "");
    setIsDescriptionEditing(false);
    setIsEditMode(false);
    setTaskDraft("");
    setCommentDraft("");
    setActionError(null);
    setDraftEditSettings(
      savedEditSettingsByKey[cur.key] ?? {
        ...createDefaultEditorDocument(DEFAULT_EDITOR_WIDTH, DEFAULT_EDITOR_HEIGHT),
        rotation: DEFAULT_ROTATION_DEGREES,
      },
    );
    setZoom(1);
  }, [cur, descriptionByKey, savedEditSettingsByKey]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIdx((value) => Math.max(0, value - 1));
      if (e.key === "ArrowRight") {
        setIdx((value) => Math.min(items.length - 1, value + 1));
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [items.length, onClose, open]);

  useEffect(() => {
    if (!open || !cur) return;

    let cancelled = false;

    async function loadPersistentState() {
      setLoadingKey(cur.key);

      try {
        const originalUrl = await getCompanyCamSignedUrl(cur.key, "original");
        const [asset, sourceImage] = await Promise.all([
          ensureProjectPhotoAsset({
            projectId,
            section: cur.section,
            storagePath: cur.key,
            originalFilename: cur.name,
            mediaKind: "image",
            uploaderId: cur.uploaderId ?? null,
            uploaderEmail: cur.uploaderEmail ?? null,
            uploaderName: cur.uploaderName ?? null,
            locationText: cur.location_label ?? null,
            createdAt: cur.created_at,
          }),
          sourceImageByKey[cur.key] ?? loadHtmlImage(originalUrl),
        ]);

        const [taskRows, commentRows, latestEdit] = await Promise.all([
          listProjectPhotoTasks(asset.id),
          listProjectPhotoComments(asset.id),
          getLatestProjectPhotoEdit(asset.id),
        ]);

        if (cancelled) return;

        setAssetIdByKey((prev) => ({ ...prev, [cur.key]: asset.id }));
        setOriginalUrlByKey((prev) => ({ ...prev, [cur.key]: originalUrl }));
        if (sourceImage) {
          setSourceImageByKey((prev) => ({ ...prev, [cur.key]: sourceImage }));
        }
        setDescriptionByKey((prev) => ({
          ...prev,
          [cur.key]: asset.description ?? "",
        }));
        setTasksByKey((prev) => ({
          ...prev,
          [cur.key]: taskRows.map((task) => ({
            id: task.id,
            label: task.task_text,
            createdAt: task.created_at,
            createdByLabel: displayActorLabel({
              name: task.created_by_name,
              email: task.created_by_email,
            }),
          })),
        }));
        setCommentsByKey((prev) => ({
          ...prev,
          [cur.key]: commentRows.map((comment) => ({
            id: comment.id,
            text: comment.comment_text,
            postedAt: comment.created_at,
            postedByLabel: displayActorLabel({
              name: comment.created_by_name,
              email: comment.created_by_email,
            }),
          })),
        }));
        setSavedEditSettingsByKey((prev) => ({
          ...prev,
          [cur.key]:
            sourceImage && cur.signedUrl
              ? {
                  ...sanitizeEditorDocument(
                    latestEdit?.edit_json,
                    sourceImage.naturalWidth,
                    sourceImage.naturalHeight,
                  ),
                  rotation: DEFAULT_ROTATION_DEGREES,
                }
              : {
                  ...createDefaultEditorDocument(
                    DEFAULT_EDITOR_WIDTH,
                    DEFAULT_EDITOR_HEIGHT,
                  ),
                  rotation: DEFAULT_ROTATION_DEGREES,
                },
        }));
        setEditVersionByKey((prev) => ({
          ...prev,
          [cur.key]: latestEdit?.version_no ?? 0,
        }));

        if (latestEdit?.rendered_storage_path) {
          const signedUrl = await getCompanyCamSignedUrl(
            latestEdit.rendered_storage_path,
            "original",
          );

          if (!cancelled && signedUrl) {
            setRenderedUrlByKey((prev) => ({
              ...prev,
              [cur.key]: signedUrl,
            }));
          }
        } else if (!cancelled) {
          setRenderedUrlByKey((prev) => {
            const next = { ...prev };
            delete next[cur.key];
            return next;
          });
        }
        setLoadErrorByKey((prev) => {
          const next = { ...prev };
          delete next[cur.key];
          return next;
        });
      } catch (err) {
        if (cancelled) return;

        setLoadErrorByKey((prev) => ({
          ...prev,
          [cur.key]:
            err instanceof Error ? err.message : "Unable to load photo details.",
        }));
      } finally {
        if (!cancelled) {
          setLoadingKey((prev) => (prev === cur.key ? null : prev));
        }
      }
    }

    void loadPersistentState();

    return () => {
      cancelled = true;
    };
  }, [cur, open, projectId, reloadToken]);

  if (!open || !cur) return null;

  async function saveDescription() {
    if (!currentAssetId) return;

    setSavingDescription(true);
    setActionError(null);
    const previousValue = descriptionByKey[cur.key] ?? "";
    try {
      const nextValue = sanitizeProjectPhotoDescription(draftDescription);
      setDescriptionByKey((prev) => ({ ...prev, [cur.key]: nextValue }));
      await updateProjectPhotoDescription(currentAssetId, nextValue);
      setIsDescriptionEditing(false);
    } catch (err) {
      setDescriptionByKey((prev) => ({ ...prev, [cur.key]: previousValue }));
      setActionError(
        err instanceof Error ? err.message : "Unable to save description.",
      );
    } finally {
      setSavingDescription(false);
    }
  }

  async function addTask() {
    const value = sanitizeProjectPhotoTaskText(taskDraft);
    if (!value || !currentAssetId) return;

    setAddingTask(true);
    setActionError(null);
    const optimisticTask: TaskItem = {
      id: `pending-${cryptoRandomId()}`,
      label: value,
      createdAt: new Date().toISOString(),
      createdByLabel: displayActorLabel({ email: actorEmail }),
    };

    setTasksByKey((prev) => ({
      ...prev,
      [cur.key]: [...(prev[cur.key] ?? []), optimisticTask],
    }));
    setTaskDraft("");

    try {
      const task = await createProjectPhotoTask({
        assetId: currentAssetId,
        taskText: value,
        actorId,
        actorEmail,
        actorName: actorEmail ?? null,
      });

      setTasksByKey((prev) => ({
        ...prev,
        [cur.key]: (prev[cur.key] ?? []).map((existing) =>
          existing.id === optimisticTask.id
            ? {
                id: task.id,
                label: task.task_text,
                createdAt: task.created_at,
                createdByLabel: displayActorLabel({
                  name: task.created_by_name,
                  email: task.created_by_email,
                }),
              }
            : existing,
        ),
      }));
    } catch (err) {
      setTasksByKey((prev) => ({
        ...prev,
        [cur.key]: (prev[cur.key] ?? []).filter(
          (task) => task.id !== optimisticTask.id,
        ),
      }));
      setTaskDraft(value);
      setActionError(err instanceof Error ? err.message : "Unable to add task.");
    } finally {
      setAddingTask(false);
    }
  }

  async function removeTask(taskId: string) {
    setDeletingTaskId(taskId);
    setActionError(null);
    const previousTasks = currentTasks;
    setTasksByKey((prev) => ({
      ...prev,
      [cur.key]: (prev[cur.key] ?? []).filter((task) => task.id !== taskId),
    }));

    try {
      await deleteProjectPhotoTask(taskId);
    } catch (err) {
      setTasksByKey((prev) => ({ ...prev, [cur.key]: previousTasks }));
      setActionError(
        err instanceof Error ? err.message : "Unable to delete task.",
      );
    } finally {
      setDeletingTaskId(null);
    }
  }

  async function postComment() {
    const value = sanitizeProjectPhotoCommentText(commentDraft);
    if (!value || !currentAssetId) return;

    setPostingComment(true);
    setActionError(null);
    const optimisticComment: CommentItem = {
      id: `pending-${cryptoRandomId()}`,
      text: value,
      postedAt: new Date().toISOString(),
      postedByLabel: displayActorLabel({ email: actorEmail }),
    };

    setCommentsByKey((prev) => ({
      ...prev,
      [cur.key]: [...(prev[cur.key] ?? []), optimisticComment],
    }));
    setCommentDraft("");

    try {
      const comment = await createProjectPhotoComment({
        assetId: currentAssetId,
        commentText: value,
        actorId,
        actorEmail,
        actorName: actorEmail ?? null,
      });

      setCommentsByKey((prev) => ({
        ...prev,
        [cur.key]: (prev[cur.key] ?? []).map((existing) =>
          existing.id === optimisticComment.id
            ? {
                id: comment.id,
                text: comment.comment_text,
                postedAt: comment.created_at,
                postedByLabel: displayActorLabel({
                  name: comment.created_by_name,
                  email: comment.created_by_email,
                }),
              }
            : existing,
        ),
      }));
    } catch (err) {
      setCommentsByKey((prev) => ({
        ...prev,
        [cur.key]: (prev[cur.key] ?? []).filter(
          (comment) => comment.id !== optimisticComment.id,
        ),
      }));
      setCommentDraft(value);
      setActionError(
        err instanceof Error ? err.message : "Unable to post comment.",
      );
    } finally {
      setPostingComment(false);
    }
  }

  async function toggleFullscreen() {
    const root = imagePaneRef.current;
    if (!root) return;

    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    await root.requestFullscreen();
  }

  async function saveEditedPhoto() {
    if (!cur || !currentAssetId || !currentSourceImage) return;

    setSavingEdit(true);
    setActionError(null);
    try {
      const blob = await renderEditorDocumentToBlob({
        sourceImage: currentSourceImage,
        doc: draftEditSettings,
      });

      const renderedStoragePath = buildEditStoragePath(projectId, cur.key);
      const { error: uploadError } = await supabase.storage
        .from(PHOTO_MODAL_BUCKET)
        .upload(renderedStoragePath, blob, {
          contentType: "image/png",
          upsert: false,
          cacheControl: COMPANY_CAM_CACHE_CONTROL,
        });

      if (uploadError) throw uploadError;

      const nextVersion = (editVersionByKey[cur.key] ?? 0) + 1;
      await createProjectPhotoEdit({
        assetId: currentAssetId,
        versionNo: nextVersion,
        editJson: draftEditSettings as unknown as Record<string, unknown>,
        renderedStoragePath,
        actorId,
        actorEmail,
        actorName: actorEmail ?? null,
      });

      const signedUrl = await getCompanyCamSignedUrl(
        renderedStoragePath,
        "original",
      );

      setEditVersionByKey((prev) => ({ ...prev, [cur.key]: nextVersion }));
      setSavedEditSettingsByKey((prev) => ({
        ...prev,
        [cur.key]: draftEditSettings,
      }));
      if (signedUrl) {
        setRenderedUrlByKey((prev) => ({
          ...prev,
          [cur.key]: signedUrl,
        }));
      }
      setIsEditMode(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to save edited photo.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function downloadCurrentImage() {
    if (isEditMode && draftEditSettings && currentSourceImage) {
      const blob = await renderEditorDocumentToBlob({
        sourceImage: currentSourceImage,
        doc: draftEditSettings,
      });
      const objectUrl = window.URL.createObjectURL(blob);

      try {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = buildEditedPhotoDownloadName(cur.name);
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        window.URL.revokeObjectURL(objectUrl);
      }
      return;
    }

    if (currentDisplayUrl) {
      await downloadMediaFile({
        url: currentDisplayUrl,
        filename: cur.name || "download.png",
      });
      return;
    }

    await onDownload?.(cur);
  }

  if (isEditMode) {
    return (
      <div className="fixed inset-0 z-[220] bg-black/90">
        {draftEditSettings && currentSourceImage ? (
          <PhotoCanvasEditor
            image={currentSourceImage}
            value={draftEditSettings}
            onChange={(next) =>
              setDraftEditSettings({
                ...next,
                rotation: DEFAULT_ROTATION_DEGREES,
              })
            }
            onCancel={() => {
              setDraftEditSettings(currentSavedEditSettings);
              setIsEditMode(false);
            }}
            onSave={() => void saveEditedPhoto()}
            onExport={() => void downloadCurrentImage()}
            saving={savingEdit}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-200">
            Loading editor...
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[220] bg-black/90"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full flex-col lg:flex-row">
        <div className="relative flex min-h-[46vh] flex-1 items-center justify-center bg-black">
          <CompanyCamPhotoModalToolbar
            onDelete={() => void onDelete?.(cur)}
            onDownload={() => void downloadCurrentImage()}
            onStartEdit={() => {
              setDraftEditSettings(
                currentSavedEditSettings ??
                  (currentSourceImage
                    ? createDefaultEditorDocument(
                        currentSourceImage.naturalWidth,
                        currentSourceImage.naturalHeight,
                      )
                    : null),
              );
              setIsEditMode(true);
            }}
            onToggleFullscreen={() => void toggleFullscreen()}
            onZoomIn={() =>
              setZoom((value) => Math.min(MAX_PHOTO_ZOOM, value + PHOTO_ZOOM_STEP))
            }
            onZoomOut={() =>
              setZoom((value) => Math.max(MIN_PHOTO_ZOOM, value - PHOTO_ZOOM_STEP))
            }
          />

          <CompanyCamPhotoModalStage
            alt={cur.name}
            currentImageRenderUrl={currentImageRenderUrl}
            imagePaneRef={imagePaneRef}
            imageStyle={{
              filter: isEditMode
                ? `brightness(${draftEditSettings.brightness}%) contrast(${draftEditSettings.contrast}%) saturate(${draftEditSettings.saturation}%)`
                : undefined,
              transform: `scale(${zoom}) rotate(${isEditMode ? draftEditSettings.rotation : 0}deg)`,
            }}
            index={idx}
            itemCount={items.length}
            onNext={() =>
              setIdx((value) => Math.min(items.length - 1, value + 1))
            }
            onPrev={() => setIdx((value) => Math.max(0, value - 1))}
          />
        </div>

        <CompanyCamPhotoSidebar
          addingTask={addingTask}
          commentDraft={commentDraft}
          currentAssetId={currentAssetId}
          currentActionError={actionError ?? ""}
          currentComments={currentComments}
          currentDescription={currentDescription}
          currentLoadError={currentLoadError}
          currentTasks={currentTasks}
          cur={cur}
          deletingTaskId={deletingTaskId}
          draftDescription={draftDescription}
          isCurrentLoading={isCurrentLoading}
          isDescriptionEditing={isDescriptionEditing}
          postingComment={postingComment}
          projectSubtitle={projectSubtitle}
          projectTitle={projectTitle}
          savingDescription={savingDescription}
          taskDraft={taskDraft}
          onAddTask={addTask}
          onClose={onClose}
          onCommentDraftChange={setCommentDraft}
          onDescriptionDraftChange={setDraftDescription}
          onDescriptionEditingChange={setIsDescriptionEditing}
          onPostComment={postComment}
          onRemoveTask={removeTask}
          onRetryLoad={() => setReloadToken((value) => value + 1)}
          onSaveDescription={saveDescription}
          onTaskDraftChange={setTaskDraft}
        />
      </div>
    </div>
  );
}
