import { useEffect, useMemo, useRef, useState } from "react";
import type { CompanyCamLightboxItem } from "../../companycam/types";
import { supabase } from "../../../supabaseClient";
import {
  ConfirmDialog,
  StateBlock,
} from "../../shared/components/AppShellPrimitives";
import { CompanyCamPhotoModal } from "./CompanyCamPhotoModal";
import { COMPANY_CAM_CACHE_CONTROL, forgetCompanyCamSignedUrls, getCompanyCamSignedUrl, getCompanyCamSignedUrls } from "./signedUrlCache";
import {
  ensureProjectPhotoAsset,
  insertProjectPhotoComments,
  insertProjectPhotoTasks,
  listProjectPhotoComments,
  listProjectPhotoTasks,
} from "./photoPersistence";
import { PROJECT_PHOTO_BUCKET } from "./projectPhotoConstants";
import { downloadMediaFile } from "./projectPhotoDownload";
import {
  BulkSelectionToolbar,
  SectionCard,
} from "./ProjectPhotoSectionCards";
import {
  clearCoverPreference,
  createSignedUrl,
  createSignedUrls,
  deletePhotoMetadata,
  deleteStorageFile,
  duplicateStorageFile,
  insertPhotoMetadata,
  insertPhotoMetadataFromExisting,
  loadCoverPreference,
  loadPhotoMetadata,
  saveCoverPreference,
} from "./projectPhotoApi";
import type {
  BulkToolbarActionKey,
  MediaItem,
  MediaKind,
  ProjectPhotoSectionProps,
  SectionKey,
} from "./projectPhotoTypes";
import {
  buildProjectPhotoPath,
  formatCaptionDateTime,
  getUploaderLabel,
  isLikelyImage,
  isLikelyPdf,
  mediaKindFromItemName,
} from "./projectPhotoUtils";
import {
  sanitizeProjectPhotoCommentText,
  sanitizeProjectPhotoTaskText,
} from "./projectPhotoSecurity";

const ACCEPTED_UPLOAD_TYPES = "image/*,application/pdf,.txt,.doc,.docx,.xls,.xlsx";

function mediaKindFromMetadata(name: string, mimeType?: string | null): MediaKind {
  if (mimeType?.startsWith("image/") || isLikelyImage(name)) return "image";
  if (mimeType === "application/pdf" || isLikelyPdf(name)) return "pdf";
  return "other";
}

function createPlaceholderCover(projectId: string) {
  return {
    projectId,
    storagePath: null,
    signedUrl: null,
    source: "placeholder" as const,
  };
}

/** Converts database rows into UI media items and batches signed URL creation. */
async function loadSectionMedia(projectId: string, section: SectionKey) {
  const photoRows = await loadPhotoMetadata(projectId, section);
  const mappedWithoutUrls: MediaItem[] = photoRows.map((row) => {
    const name = row.original_filename || row.storage_path.split("/").pop() || "file";
    const kind = mediaKindFromMetadata(name, row.mime_type);

    return {
      key: row.storage_path,
      name,
      section,
      kind,
      url: "",
      createdAt: row.created_at,
      originalFilename: row.original_filename,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      createdById: row.created_by,
      locationLabel: row.location_label ?? null,
      takenAt: row.taken_at,
      uploaderName: row.created_by_name ?? null,
      uploaderEmail: row.created_by_email ?? null,
      uploaderLabel: getUploaderLabel({
        name: row.created_by_name,
        email: row.created_by_email,
      }),
    };
  });

  const imagePaths = mappedWithoutUrls
    .filter((item) => item.kind === "image")
    .map((item) => item.key);
  const nonImagePaths = mappedWithoutUrls
    .filter((item) => item.kind !== "image")
    .map((item) => item.key);

  const [thumbUrlMap, fileUrlMap] = await Promise.all([
    getCompanyCamSignedUrls(imagePaths, "thumb"),
    createSignedUrls(projectId, nonImagePaths),
  ]);

  return mappedWithoutUrls.map((item) => ({
    ...item,
    url:
      item.kind === "image"
        ? (thumbUrlMap.get(item.key) ?? "")
        : (fileUrlMap.get(item.key) ?? ""),
  }));
}

export function ProjectPhotoSection({
  projectId,
  projectName,
  projectSubtitle,
  actorEmail,
  actorId,
  projectLocationAddress,
  onCoverResolved,
  onMediaChanged,
}: ProjectPhotoSectionProps) {
  const fileRefDailies = useRef<HTMLInputElement | null>(null);
  const fileRefProject = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploadingDailies, setUploadingDailies] = useState(false);
  const [uploadingProject, setUploadingProject] = useState(false);
  const [errorDailies, setErrorDailies] = useState<string | null>(null);
  const [errorProject, setErrorProject] = useState<string | null>(null);
  const [dailiesItems, setDailiesItems] = useState<MediaItem[]>([]);
  const [projectItems, setProjectItems] = useState<MediaItem[]>([]);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [duplicatingPath, setDuplicatingPath] = useState<string | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [bulkActionMenuOpen, setBulkActionMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStartIndex, setModalStartIndex] = useState(0);
  const [pendingDeleteItems, setPendingDeleteItems] = useState<MediaItem[]>([]);

  const allItems = useMemo(
    () => [...dailiesItems, ...projectItems],
    [dailiesItems, projectItems],
  );
  const allItemKeys = useMemo(
    () => new Set(allItems.map((item) => item.key)),
    [allItems],
  );
  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedKeys.has(item.key)),
    [allItems, selectedKeys],
  );
  const modalItems = useMemo<CompanyCamLightboxItem[]>(
    () =>
      allItems
        .filter((item) => item.kind === "image")
        .map((item) => ({
          key: item.key,
          name: item.name,
          section: item.section,
          signedUrl: item.url,
          created_at: item.createdAt,
          location_label: item.locationLabel ?? null,
          uploaderId: item.createdById ?? null,
          uploaderName: item.uploaderName ?? null,
          uploaderEmail: item.uploaderEmail ?? null,
          uploaderLabel: item.uploaderLabel,
        })),
    [allItems],
  );

  /** Publishes the explicit cover, newest image, or placeholder in one linear pass. */
  function resolveAndPublishCover(
    dailies: MediaItem[],
    project: MediaItem[],
    explicitCoverPath: string | null,
  ) {
    let latestImage: MediaItem | null = null;
    let explicitItem: MediaItem | null = null;

    for (const item of [...project, ...dailies]) {
      if (item.kind !== "image") continue;
      if (item.key === explicitCoverPath) explicitItem = item;
      if (
        !latestImage ||
        String(item.createdAt ?? "").localeCompare(String(latestImage.createdAt ?? "")) > 0
      ) {
        latestImage = item;
      }
    }

    const cover = explicitItem ?? latestImage;
    if (!cover) {
      onCoverResolved?.(createPlaceholderCover(projectId));
      return;
    }

    onCoverResolved?.({
      projectId,
      storagePath: cover.key,
      signedUrl: cover.url,
      source: explicitItem ? "explicit" : "latest-image",
    });
  }

  async function loadAll() {
    setLoading(true);
    setErrorDailies(null);
    setErrorProject(null);

    try {
      const [dailies, project, coverPref] = await Promise.all([
        loadSectionMedia(projectId, "dailies"),
        loadSectionMedia(projectId, "project"),
        loadCoverPreference(projectId),
      ]);

      setDailiesItems(dailies);
      setProjectItems(project);

      const explicitPath = coverPref?.storage_path ?? null;
      setCoverPath(explicitPath);
      resolveAndPublishCover(dailies, project, explicitPath);
    } catch (e) {
      console.error("[CompanyCam load] error", e);
      const msg = e instanceof Error ? e.message : String(e);
      setErrorDailies(msg);
      setErrorProject(msg);
      onCoverResolved?.(createPlaceholderCover(projectId));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [projectId]);

  useEffect(() => {
    setSelectedKeys((prev) => {
      const next = new Set([...prev].filter((key) => allItemKeys.has(key)));
      return next.size === prev.size ? prev : next;
    });
  }, [allItemKeys]);

  useEffect(() => {
    if (selectedKeys.size === 0) setBulkActionMenuOpen(false);
  }, [selectedKeys.size]);

  function clearSelection() {
    setSelectedKeys(new Set());
    setBulkActionMenuOpen(false);
  }

  function toggleItemSelection(item: MediaItem, checked: boolean) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (checked) next.add(item.key);
      else next.delete(item.key);
      return next;
    });
  }

  function toggleGroupSelection(items: MediaItem[], checked: boolean) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        if (checked) next.add(item.key);
        else next.delete(item.key);
      }
      return next;
    });
  }

  async function openPhotoModal(item: MediaItem) {
    if (item.kind !== "image") return;

    const nextIndex = modalItems.findIndex((candidate) => candidate.key === item.key);
    setModalStartIndex(nextIndex >= 0 ? nextIndex : 0);
    setModalOpen(true);

    try {
      const originalUrl = await getCompanyCamSignedUrl(item.key, "original");
      const applyOriginalUrl = (items: MediaItem[]) =>
        items.map((candidate) =>
          candidate.key === item.key ? { ...candidate, url: originalUrl } : candidate,
        );

      if (item.section === "dailies") {
        setDailiesItems((prev) => applyOriginalUrl(prev));
      } else {
        setProjectItems((prev) => applyOriginalUrl(prev));
      }
    } catch (err) {
      console.error("[CompanyCam] Failed to load full image URL", err);
    }
  }

  async function uploadFiles(section: SectionKey, files: FileList | null) {
    if (!files || files.length === 0) return;

    const setUploading =
      section === "dailies" ? setUploadingDailies : setUploadingProject;
    const setErr = section === "dailies" ? setErrorDailies : setErrorProject;

    setUploading(true);
    setErr(null);

    try {
      for (const file of Array.from(files)) {
        const path = buildProjectPhotoPath(projectId, section, file.name);

        const { error } = await supabase.storage
          .from(PROJECT_PHOTO_BUCKET)
          .upload(path, file, {
            upsert: false,
            contentType: file.type || undefined,
            cacheControl: COMPANY_CAM_CACHE_CONTROL,
          });

        if (error) throw error;

        await insertPhotoMetadata({
          projectId,
          section,
          storagePath: path,
          file,
          actorId,
          actorEmail,
        });

        await ensureProjectPhotoAsset({
          projectId,
          section,
          storagePath: path,
          originalFilename: file.name,
          mediaKind: mediaKindFromItemName(file.name),
          uploaderId: actorId ?? null,
          uploaderEmail: actorEmail ?? null,
          uploaderName: null,
          locationText: null,
          takenAt: null,
        });
      }

      await loadAll();
      onMediaChanged?.();
    } catch (e) {
      console.error("[CompanyCam upload] error", e);
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  }

  async function handleSetCover(item: MediaItem) {
    if (item.kind !== "image") return;

    try {
      await saveCoverPreference({
        projectId,
        storagePath: item.key,
        section: item.section,
        actorId,
        actorEmail,
      });

      setCoverPath(item.key);
      onCoverResolved?.({
        projectId,
        storagePath: item.key,
        signedUrl: item.url,
        source: "explicit",
      });
      onMediaChanged?.();
    } catch (e) {
      console.error("[CompanyCam set cover] error", e);
      const msg = e instanceof Error ? e.message : String(e);
      setErrorProject(msg);
      setErrorDailies(msg);
    }
  }

  async function ensureAssetForMediaItem(
    item: Pick<
      MediaItem,
      | "key"
      | "name"
      | "section"
      | "kind"
      | "locationLabel"
      | "takenAt"
      | "createdAt"
      | "createdById"
      | "uploaderEmail"
      | "uploaderName"
    >,
    overrides?: {
      storagePath?: string;
      name?: string;
      createdAt?: string;
      description?: string | null;
    },
  ) {
    return ensureProjectPhotoAsset({
      projectId,
      section: item.section,
      storagePath: overrides?.storagePath ?? item.key,
      originalFilename: overrides?.name ?? item.name,
      mediaKind: item.kind,
      uploaderId: item.createdById ?? null,
      uploaderEmail: item.uploaderEmail ?? null,
      uploaderName: item.uploaderName ?? null,
      locationText: item.locationLabel ?? null,
      takenAt: item.takenAt ?? null,
      createdAt: overrides?.createdAt ?? item.createdAt ?? undefined,
      description: overrides?.description,
    });
  }

  async function cloneAssetPersistenceFromSource(args: {
    source: MediaItem;
    destinationPath: string;
    destinationName: string;
    destinationCreatedAt: string;
  }) {
    const sourceAsset = await ensureAssetForMediaItem(args.source);
    const destinationAsset = await ensureAssetForMediaItem(args.source, {
      storagePath: args.destinationPath,
      name: args.destinationName,
      createdAt: args.destinationCreatedAt,
      description: sourceAsset.description ?? "",
    });

    const [sourceTasks, sourceComments] = await Promise.all([
      listProjectPhotoTasks(sourceAsset.id),
      listProjectPhotoComments(sourceAsset.id),
    ]);

    await Promise.all([
      insertProjectPhotoTasks({
        assetId: destinationAsset.id,
        tasks: sourceTasks.map((task) => ({
          taskText: sanitizeProjectPhotoTaskText(task.task_text),
          actorEmail: task.created_by_email,
          actorName: task.created_by_name,
        })),
      }),
      insertProjectPhotoComments({
        assetId: destinationAsset.id,
        comments: sourceComments.map((comment) => ({
          commentText: sanitizeProjectPhotoCommentText(comment.comment_text),
          actorEmail: comment.created_by_email,
          actorName: comment.created_by_name,
        })),
      }),
    ]);
  }

  function insertDuplicateIntoLocalState(source: MediaItem, duplicate: MediaItem) {
    const insertNextToSource = (items: MediaItem[]) => {
      const index = items.findIndex((x) => x.key === source.key);
      if (index < 0) return [duplicate, ...items];

      const next = [...items];
      next.splice(index + 1, 0, duplicate);
      return next;
    };

    if (source.section === "dailies") {
      setDailiesItems((prev) => insertNextToSource(prev));
    } else {
      setProjectItems((prev) => insertNextToSource(prev));
    }
  }

  async function handleDuplicateItem(item: MediaItem) {
    setDuplicatingPath(item.key);
    setErrorDailies(null);
    setErrorProject(null);

    try {
      const duplicatePath = buildProjectPhotoPath(projectId, item.section, item.name);
      await duplicateStorageFile({
        projectId,
        sourcePath: item.key,
        destinationPath: duplicatePath,
        contentType: item.mimeType,
      });

      const duplicateCreatedAt = new Date().toISOString();
      await insertPhotoMetadataFromExisting({
        projectId,
        section: item.section,
        source: item,
        storagePath: duplicatePath,
        createdAt: duplicateCreatedAt,
      });
      await cloneAssetPersistenceFromSource({
        source: item,
        destinationPath: duplicatePath,
        destinationName: item.name,
        destinationCreatedAt: duplicateCreatedAt,
      });

      const signedUrl = await createSignedUrl(projectId, duplicatePath);
      insertDuplicateIntoLocalState(item, {
        ...item,
        key: duplicatePath,
        url: signedUrl,
        createdAt: duplicateCreatedAt,
      });
      onMediaChanged?.();
    } catch (e) {
      console.error("[CompanyCam duplicate] error", e);
      const msg = e instanceof Error ? e.message : String(e);
      setErrorDailies(msg);
      setErrorProject(msg);
      await loadAll();
    } finally {
      setDuplicatingPath(null);
    }
  }

  async function handleDeleteItem(item: MediaItem) {
    setPendingDeleteItems([item]);
  }

  function removeItemFromLocalState(item: MediaItem) {
    if (item.section === "dailies") {
      setDailiesItems((prev) => prev.filter((x) => x.key !== item.key));
    } else {
      setProjectItems((prev) => prev.filter((x) => x.key !== item.key));
    }
  }

  async function handleDeleteItemWithoutConfirm(item: MediaItem) {
    setDeletingPath(item.key);
    setErrorDailies(null);
    setErrorProject(null);

    try {
      const isDeletingCurrentCover = coverPath === item.key;
      await deleteStorageFile(projectId, item.key);
      await deletePhotoMetadata(item.key);
      forgetCompanyCamSignedUrls([item.key]);

      if (isDeletingCurrentCover) {
        await clearCoverPreference(projectId);
        setCoverPath(null);
      }

      removeItemFromLocalState(item);
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        next.delete(item.key);
        return next;
      });

      const nextDailies =
        item.section === "dailies"
          ? dailiesItems.filter((x) => x.key !== item.key)
          : dailiesItems;
      const nextProject =
        item.section === "project"
          ? projectItems.filter((x) => x.key !== item.key)
          : projectItems;

      resolveAndPublishCover(
        nextDailies,
        nextProject,
        isDeletingCurrentCover ? null : coverPath,
      );

      await loadAll();
      onMediaChanged?.();
    } catch (e) {
      console.error("[CompanyCam delete] error", e);
      const msg = e instanceof Error ? e.message : String(e);
      setErrorDailies(msg);
      setErrorProject(msg);
      await loadAll();
      throw e;
    } finally {
      setDeletingPath(null);
    }
  }

  async function runBulkAction(actionKey: BulkToolbarActionKey) {
    if (selectedItems.length === 0) return;

    if (
      actionKey === "pages" ||
      actionKey === "reports" ||
      actionKey === "create-before-after" ||
      actionKey === "share" ||
      actionKey === "tag"
    ) {
      window.alert(`${actionKey.replace(/-/g, " ")} is not implemented yet.`);
      setBulkActionMenuOpen(false);
      return;
    }

    if (actionKey === "set-cover") {
      const firstImage = selectedItems.find((item) => item.kind === "image");
      if (!firstImage) {
        window.alert("Select at least one image to set a cover photo.");
        return;
      }

      await handleSetCover(firstImage);
      clearSelection();
      return;
    }

    if (actionKey === "download") {
      for (const item of selectedItems) {
        const downloadUrl =
          item.kind === "image"
            ? await getCompanyCamSignedUrl(item.key, "original")
            : item.url;
        if (downloadUrl) {
          await downloadMediaFile({ url: downloadUrl, filename: item.name });
        }
      }
      clearSelection();
      return;
    }

    if (actionKey === "duplicate") {
      for (const item of selectedItems) {
        await handleDuplicateItem(item);
      }
      clearSelection();
      return;
    }

    if (actionKey === "trash") {
      setPendingDeleteItems([...selectedItems]);
    }
  }

  async function handleModalDelete(item: CompanyCamLightboxItem) {
    const sourceItem = allItems.find((candidate) => candidate.key === item.key);
    if (!sourceItem) return;
    setPendingDeleteItems([sourceItem]);
    setModalOpen(false);
  }

  async function handleConfirmDelete() {
    const itemsToDelete = [...pendingDeleteItems];
    if (itemsToDelete.length === 0) return;

    for (const item of itemsToDelete) {
      await handleDeleteItemWithoutConfirm(item);
    }

    clearSelection();
    setPendingDeleteItems([]);
  }

  async function handleModalDownload(item: CompanyCamLightboxItem) {
    if (!item.signedUrl) {
      window.alert("File URL is unavailable.");
      return;
    }

    await downloadMediaFile({ url: item.signedUrl, filename: item.name });
  }

  if (loading) {
    return (
      <StateBlock
        title="Loading project media..."
        detail="Pulling dailies, project uploads, and cover preferences."
        tone="loading"
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {selectedItems.length > 0 ? (
        <BulkSelectionToolbar
          selectedCount={selectedItems.length}
          actionOpen={bulkActionMenuOpen}
          onToggleActionMenu={() => setBulkActionMenuOpen((prev) => !prev)}
          onRunAction={(key) => void runBulkAction(key)}
          onClearSelection={clearSelection}
        />
      ) : null}

      <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row">
        <input
          ref={fileRefDailies}
          type="file"
          multiple
          accept={ACCEPTED_UPLOAD_TYPES}
          className="hidden"
          onChange={(e) => {
            void uploadFiles("dailies", e.target.files);
            e.currentTarget.value = "";
          }}
        />

        <input
          ref={fileRefProject}
          type="file"
          multiple
          accept={ACCEPTED_UPLOAD_TYPES}
          className="hidden"
          onChange={(e) => {
            void uploadFiles("project", e.target.files);
            e.currentTarget.value = "";
          }}
        />

        <div className="min-h-0 flex-1">
          <SectionCard
            title="Dailies"
            subtitle="Daily work progress pictures + documents"
            items={dailiesItems}
            projectLocationAddress={projectLocationAddress}
            uploading={uploadingDailies}
            error={errorDailies}
            onUploadClick={() => fileRefDailies.current?.click()}
            onRefresh={() => void loadAll()}
            currentCoverPath={coverPath}
            onSetCover={handleSetCover}
            onDuplicate={handleDuplicateItem}
            onDelete={handleDeleteItem}
            selectedKeys={selectedKeys}
            onToggleItemSelected={toggleItemSelection}
            onToggleGroupSelected={toggleGroupSelection}
            onOpenItem={openPhotoModal}
            duplicatingPath={duplicatingPath}
            deletingPath={deletingPath}
          />
        </div>

        <div className="min-h-0 flex-1">
          <SectionCard
            title="Project"
            subtitle="Project progress pictures + documents"
            items={projectItems}
            projectLocationAddress={projectLocationAddress}
            uploading={uploadingProject}
            error={errorProject}
            onUploadClick={() => fileRefProject.current?.click()}
            onRefresh={() => void loadAll()}
            currentCoverPath={coverPath}
            onSetCover={handleSetCover}
            onDuplicate={handleDuplicateItem}
            onDelete={handleDeleteItem}
            selectedKeys={selectedKeys}
            onToggleItemSelected={toggleItemSelection}
            onToggleGroupSelected={toggleGroupSelection}
            onOpenItem={openPhotoModal}
            duplicatingPath={duplicatingPath}
            deletingPath={deletingPath}
          />
        </div>
      </div>

      <CompanyCamPhotoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        items={modalItems}
        startIndex={modalStartIndex}
        projectId={projectId}
        projectTitle={projectName}
        projectSubtitle={projectLocationAddress ?? projectSubtitle}
        actorId={actorId}
        actorEmail={actorEmail}
        onDelete={(item) => void handleModalDelete(item)}
        onDownload={(item) => void handleModalDownload(item)}
      />

      <ConfirmDialog
        open={pendingDeleteItems.length > 0}
        title={
          pendingDeleteItems.length > 1 ? "Delete selected uploads" : "Delete upload"
        }
        message={
          pendingDeleteItems.length > 1
            ? `Delete ${pendingDeleteItems.length} selected item(s)? This action cannot be undone.`
            : `Delete "${pendingDeleteItems[0]?.name ?? "upload"}"? This action cannot be undone.`
        }
        confirmLabel={
          pendingDeleteItems.length > 1 ? "Delete selected" : "Delete upload"
        }
        busy={!!deletingPath}
        onCancel={() => {
          if (deletingPath) return;
          setPendingDeleteItems([]);
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
