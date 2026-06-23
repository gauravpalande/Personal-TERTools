import React from "react";
import {
  ArrowsPointingOutIcon,
  ArrowDownTrayIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  PencilSquareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";

type CompanyCamPhotoModalToolbarProps = {
  onDelete: () => void;
  onDownload: () => void;
  onStartEdit: () => void;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
};

/**
 * Top-left action toolbar for the CompanyCam photo modal.
 */
export function CompanyCamPhotoModalToolbar({
  onDelete,
  onDownload,
  onStartEdit,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
}: CompanyCamPhotoModalToolbarProps) {
  return (
    <div className="absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-lg">
      <button
        type="button"
        aria-label="Edit photo"
        title="Edit photo"
        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        onClick={onStartEdit}
      >
        <PencilSquareIcon className="h-6 w-6" />
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in"
        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        onClick={onZoomIn}
      >
        <MagnifyingGlassPlusIcon className="h-6 w-6" />
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out"
        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        onClick={onZoomOut}
      >
        <MagnifyingGlassMinusIcon className="h-6 w-6" />
      </button>
      <button
        type="button"
        aria-label="Full screen"
        title="Full screen"
        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        onClick={onToggleFullscreen}
      >
        <ArrowsPointingOutIcon className="h-6 w-6" />
      </button>
      <button
        type="button"
        aria-label="Download"
        title="Download"
        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        onClick={onDownload}
      >
        <ArrowDownTrayIcon className="h-6 w-6" />
      </button>
      <button
        type="button"
        aria-label="Delete"
        title="Delete"
        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
        onClick={onDelete}
      >
        <TrashIcon className="h-6 w-6" />
      </button>
    </div>
  );
}
