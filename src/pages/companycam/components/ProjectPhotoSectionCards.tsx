import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getCompanyCamSignedUrl } from "./signedUrlCache";
import {
  BULK_PLACEHOLDER_ACTIONS,
  INITIAL_MEDIA_VISIBLE_COUNT,
  MEDIA_PAGE_SIZE,
  PHOTO_ACTION_MENU_ESTIMATED_HEIGHT_PX,
  PHOTO_ACTION_MENU_GAP_PX,
  PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX,
  PHOTO_ACTION_MENU_WIDTH_PX,
  PHOTO_MENU_ACTIONS,
} from "./projectPhotoConstants";
import { downloadMediaFile } from "./projectPhotoDownload";
import type {
  BulkToolbarActionKey,
  MediaItem,
  MediaKind,
  PhotoMenuAction,
} from "./projectPhotoTypes";
import {
  formatCaptionDate,
  getPhotoLocationTooltip,
  groupItemsByUploadDate,
  initialsFromLabel,
} from "./projectPhotoUtils";

function FileBadge({ kind }: { kind: MediaKind }) {
  const label = kind === "pdf" ? "PDF" : kind === "image" ? "IMG" : "FILE";
  const bg =
    kind === "pdf"
      ? "bg-red-600"
      : kind === "image"
        ? "bg-emerald-600"
        : "bg-slate-600";

  return (
    <div
      className={`flex h-9 w-9 items-center justify-center rounded-lg ${bg} text-[11px] font-bold text-white`}
    >
      {label}
    </div>
  );
}

export function BulkSelectionToolbar({
  selectedCount,
  actionOpen,
  onToggleActionMenu,
  onRunAction,
  onClearSelection,
}: {
  selectedCount: number;
  actionOpen: boolean;
  onToggleActionMenu: () => void;
  onRunAction: (key: BulkToolbarActionKey) => void;
  onClearSelection: () => void;
}) {
  return (
    <div className="sticky top-0 z-30 rounded-xl border border-slate-800 bg-[#24344f] text-white shadow-lg">
      <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
        <button
          type="button"
          onClick={onClearSelection}
          className="h-9 w-9 rounded-full border border-white/20 bg-white/10 text-lg leading-none hover:bg-white/15"
          aria-label="Clear selected photos"
        >
          &times;
        </button>

        <div className="min-w-[96px] text-base font-semibold">
          {selectedCount} Selected
        </div>

        <div className="hidden h-8 w-px bg-white/20 sm:block" />

        <div className="relative">
          <button
            type="button"
            onClick={onToggleActionMenu}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/15"
          >
            Actions
          </button>

          {actionOpen ? (
            <div className="absolute left-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl">
              <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Photos
              </div>
              <div className="py-1">
                {PHOTO_MENU_ACTIONS.map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    onClick={() => onRunAction(action.key)}
                    className="w-full px-4 py-3 text-left text-sm hover:bg-slate-50"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {BULK_PLACEHOLDER_ACTIONS.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={() => onRunAction(action.key)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-white/10"
          >
            {action.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onRunAction("share")}
          className="rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-white/10"
        >
          Share
        </button>
      </div>
    </div>
  );
}

function MediaThumbComponent({
  item,
  isCover,
  selected,
  projectLocationAddress,
  onToggleSelected,
  onOpen,
  onSetCover,
  onDuplicate,
  onDelete,
  duplicating,
  deleting,
}: {
  item: MediaItem;
  isCover: boolean;
  selected: boolean;
  projectLocationAddress?: string | null;
  onToggleSelected: (item: MediaItem, checked: boolean) => void;
  onOpen: (item: MediaItem) => void;
  onSetCover?: (item: MediaItem) => void;
  onDuplicate?: (item: MediaItem) => void;
  onDelete?: (item: MediaItem) => void;
  duplicating?: boolean;
  deleting?: boolean;
}) {
  const [showActionMenu, setShowActionMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
    width: PHOTO_ACTION_MENU_WIDTH_PX,
  });

  function updateMenuPosition() {
    const btn = menuButtonRef.current;
    if (!btn) return;

    const rect = btn.getBoundingClientRect();
    let left = rect.right - PHOTO_ACTION_MENU_WIDTH_PX;
    if (left < PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX) {
      left = PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX;
    }
    if (
      left + PHOTO_ACTION_MENU_WIDTH_PX >
      window.innerWidth - PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX
    ) {
      left = Math.max(
        PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX,
        window.innerWidth -
          PHOTO_ACTION_MENU_WIDTH_PX -
          PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX,
      );
    }

    let top = rect.bottom + PHOTO_ACTION_MENU_GAP_PX;
    if (
      top + PHOTO_ACTION_MENU_ESTIMATED_HEIGHT_PX >
      window.innerHeight - PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX
    ) {
      top = Math.max(
        PHOTO_ACTION_MENU_VIEWPORT_MARGIN_PX,
        rect.top -
          PHOTO_ACTION_MENU_ESTIMATED_HEIGHT_PX -
          PHOTO_ACTION_MENU_GAP_PX,
      );
    }

    setMenuPosition({ top, left, width: PHOTO_ACTION_MENU_WIDTH_PX });
  }

  useLayoutEffect(() => {
    if (!showActionMenu) return;

    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);

    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [showActionMenu]);

  useEffect(() => {
    if (!showActionMenu) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowActionMenu(false);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showActionMenu]);

  const locationText = getPhotoLocationTooltip({
    photoLocationLabel: item.locationLabel,
    projectLocationAddress,
  });
  const uploaderInitials = initialsFromLabel(item.uploaderLabel);

  async function handlePhotoMenuAction(
    e: React.MouseEvent<HTMLButtonElement>,
    action: PhotoMenuAction,
  ) {
    e.preventDefault();
    e.stopPropagation();

    try {
      if (action.key === "download") {
        const downloadUrl =
          item.kind === "image"
            ? await getCompanyCamSignedUrl(item.key, "original")
            : item.url;

        if (!downloadUrl) throw new Error("File URL is unavailable.");

        await downloadMediaFile({ url: downloadUrl, filename: item.name });
      } else if (action.key === "duplicate") {
        onDuplicate?.(item);
      } else if (action.key === "set-cover") {
        onSetCover?.(item);
      } else if (action.key === "trash") {
        onDelete?.(item);
      }
    } catch (err) {
      console.error("[CompanyCam] Photo menu action failed:", action.key, err);
      window.alert(
        err instanceof Error ? err.message : "Unable to complete this action.",
      );
    } finally {
      setShowActionMenu(false);
    }
  }

  if (item.kind !== "image") {
    return (
      <div className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white hover:bg-slate-50">
        <label
          className={`absolute left-2 top-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white shadow ring-1 ring-white/80 opacity-100 transition-opacity ${
            selected
              ? "md:opacity-100"
              : "md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          }`}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={selected}
            onChange={(e) => onToggleSelected(item, e.target.checked)}
            aria-label={`Select ${item.name}`}
          />
          <span className="text-sm font-semibold text-[#2a5db0]">
            {selected ? "\u2713" : ""}
          </span>
        </label>
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="block"
          title={item.name}
        >
          <div className="flex aspect-square w-full items-center justify-center bg-slate-50">
            <div className="flex flex-col items-center gap-1 px-2">
              <FileBadge kind={item.kind} />
              <div className="line-clamp-2 text-center text-[10px] text-slate-600">
                {item.name}
              </div>
            </div>
          </div>
          <div className="truncate px-1.5 py-1 text-[10px] text-slate-700">
            {item.name}
          </div>
        </a>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      <div className="group block hover:bg-slate-100">
        <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
          <a
            href={item.url}
            className="absolute inset-0 block"
            title={locationText}
            aria-label={`${item.name} - ${locationText}`}
            onClick={(e) => {
              e.preventDefault();
              onOpen(item);
            }}
          >
            <img
              src={item.url}
              alt={item.name}
              className="h-full w-full object-cover transition-transform group-hover:scale-[1.01]"
              loading="lazy"
              decoding="async"
            />
          </a>

          {isCover ? (
            <div className="absolute left-2 top-11 z-10 rounded-md bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-semibold text-slate-900 shadow">
              Cover
            </div>
          ) : null}

          <div
            className={`absolute left-2 top-2 z-10 opacity-100 transition-opacity ${
              selected
                ? "md:opacity-100"
                : "md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            }`}
          >
            <label className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white shadow ring-1 ring-white/80">
              <input
                type="checkbox"
                className="sr-only"
                checked={selected}
                onChange={(e) => onToggleSelected(item, e.target.checked)}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Select ${item.name}`}
              />
              <span className="text-sm font-semibold text-[#2a5db0]">
                {selected ? "\u2713" : ""}
              </span>
            </label>
          </div>

          <div className="absolute bottom-2 left-2 z-10">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[11px] font-semibold text-slate-700 shadow"
              title={item.uploaderLabel}
            >
              {uploaderInitials}
            </div>
          </div>

          <div
            className="absolute right-2 top-2 z-20 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            ref={menuRef}
          >
            <button
              ref={menuButtonRef}
              type="button"
              aria-label={`Open actions for ${item.name}`}
              aria-expanded={showActionMenu}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();

                const nextOpen = !showActionMenu;
                setShowActionMenu(nextOpen);
                if (nextOpen) requestAnimationFrame(() => updateMenuPosition());
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow hover:bg-white"
            >
              <span className="-mt-[2px] text-lg leading-none">...</span>
            </button>

            {showActionMenu && typeof document !== "undefined"
              ? createPortal(
                  <div
                    className="fixed inset-0 z-[175]"
                    onMouseDown={() => setShowActionMenu(false)}
                    onTouchStart={() => setShowActionMenu(false)}
                  >
                    <div
                      className="absolute overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                      style={{
                        top: `${menuPosition.top}px`,
                        left: `${menuPosition.left}px`,
                        width: `${menuPosition.width}px`,
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                    >
                      <div className="py-1">
                        {PHOTO_MENU_ACTIONS.slice(0, 5).map((action) => (
                          <button
                            key={action.key}
                            type="button"
                            onClick={(e) => void handlePhotoMenuAction(e, action)}
                            disabled={
                              duplicating &&
                              (action.key === "duplicate" ||
                                action.key === "trash" ||
                                action.key === "set-cover")
                            }
                            className="w-full px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50"
                          >
                            {action.key === "duplicate" && duplicating
                              ? "Duplicating..."
                              : action.label}
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-slate-200" />

                      <div className="py-1">
                        {PHOTO_MENU_ACTIONS.slice(5).map((action) => (
                          <button
                            key={action.key}
                            type="button"
                            onClick={(e) => void handlePhotoMenuAction(e, action)}
                            disabled={duplicating || deleting}
                            className="w-full px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>,
                  document.body,
                )
              : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1 px-1.5 py-1.5">
        <div className="min-w-0 truncate text-[10px] text-slate-700" title={item.name}>
          {item.name}
        </div>
        <div
          className="truncate text-[10px] leading-4 text-slate-500"
          title={`${formatCaptionDate(item.createdAt)} ${item.uploaderLabel}`}
        >
          {formatCaptionDate(item.createdAt)}
          {formatCaptionDate(item.createdAt) ? " - " : ""}
          {item.uploaderLabel}
        </div>
      </div>
    </div>
  );
}

export const MediaThumb = memo(MediaThumbComponent);

export function SectionCard({
  title,
  subtitle,
  items,
  projectLocationAddress,
  selectedKeys,
  onToggleItemSelected,
  onToggleGroupSelected,
  onOpenItem,
  onUploadClick,
  uploading,
  error,
  onRefresh,
  currentCoverPath,
  onSetCover,
  onDuplicate,
  onDelete,
  duplicatingPath,
  deletingPath,
}: {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  projectLocationAddress?: string | null;
  selectedKeys: Set<string>;
  onToggleItemSelected: (item: MediaItem, checked: boolean) => void;
  onToggleGroupSelected: (items: MediaItem[], checked: boolean) => void;
  onOpenItem: (item: MediaItem) => void;
  onUploadClick: () => void;
  uploading: boolean;
  error: string | null;
  onRefresh: () => void;
  currentCoverPath: string | null;
  onSetCover: (item: MediaItem) => void;
  onDuplicate: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
  duplicatingPath: string | null;
  deletingPath: string | null;
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_MEDIA_VISIBLE_COUNT);
  const visibleItems = useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount],
  );
  const groupedItems = useMemo(
    () => groupItemsByUploadDate(visibleItems),
    [visibleItems],
  );
  const hasMoreItems = visibleCount < items.length;

  useEffect(() => {
    setVisibleCount(INITIAL_MEDIA_VISIBLE_COUNT);
  }, [items.length, title]);

  return (
    <div className="flex h-full min-h-0 flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex items-start justify-between gap-3 rounded-t-xl border-b bg-slate-50 px-3 py-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-800">{title}</div>
          {subtitle ? (
            <div className="text-[11px] text-slate-600">{subtitle}</div>
          ) : null}
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-white"
            title="Refresh"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onUploadClick}
            className="rounded bg-[#0a2a5e] px-2 py-1 text-[11px] text-white hover:opacity-90"
            disabled={uploading}
            title={`Upload to ${title}`}
          >
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="border-b bg-red-50 px-3 py-2 text-[11px] text-red-700">
          {error}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {items.length === 0 ? (
          <div className="text-[11px] text-slate-500">No uploads yet.</div>
        ) : (
          <div className="flex flex-col gap-5">
            {groupedItems.map((group) => {
              const wholeGroupSelected = group.items.every((item) =>
                selectedKeys.has(item.key),
              );

              return (
                <div key={group.key} className="flex flex-col gap-2">
                  <div className="sticky top-0 z-10 bg-white/95 py-1 backdrop-blur-sm">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 sm:text-[14px]">
                      <label className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white shadow-sm">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={wholeGroupSelected}
                          onChange={(e) =>
                            onToggleGroupSelected(group.items, e.target.checked)
                          }
                          aria-label={`Select all media for ${group.label}`}
                        />
                        <span className="text-xs font-semibold text-[#2a5db0]">
                          {wholeGroupSelected ? "\u2713" : ""}
                        </span>
                      </label>
                      {group.label}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {group.items.map((it) => (
                      <MediaThumb
                        key={it.key}
                        item={it}
                        isCover={currentCoverPath === it.key}
                        selected={selectedKeys.has(it.key)}
                        projectLocationAddress={projectLocationAddress}
                        onToggleSelected={onToggleItemSelected}
                        onOpen={onOpenItem}
                        onSetCover={onSetCover}
                        onDuplicate={onDuplicate}
                        onDelete={onDelete}
                        duplicating={duplicatingPath === it.key}
                        deleting={deletingPath === it.key}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {hasMoreItems ? (
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((value) =>
                    Math.min(value + MEDIA_PAGE_SIZE, items.length),
                  )
                }
                className="self-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Load more ({Math.min(MEDIA_PAGE_SIZE, items.length - visibleCount)}{" "}
                of {items.length - visibleCount})
              </button>
            ) : items.length > INITIAL_MEDIA_VISIBLE_COUNT ? (
              <div className="text-center text-[11px] text-slate-500">
                Showing all {items.length} uploads
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
