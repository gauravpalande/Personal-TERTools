import React, { useEffect, useMemo, useState } from "react";
import type { ProjectPhotoWithUrl } from "../../companycam/types";

type Props = {
  open: boolean;
  onClose: () => void;
  items: ProjectPhotoWithUrl[];
  startIndex: number;

  canSetCover?: boolean;
  isCurrentCover?: (item: ProjectPhotoWithUrl) => boolean;
  onSetCover?: (item: ProjectPhotoWithUrl) => void | Promise<void>;
  settingCover?: boolean;
};

export function PhotoLightbox({
  open,
  onClose,
  items,
  startIndex,
  canSetCover = false,
  isCurrentCover,
  onSetCover,
  settingCover = false,
}: Props) {
  const [idx, setIdx] = useState(startIndex);

  useEffect(() => {
    if (open) setIdx(startIndex);
  }, [open, startIndex]);

  const cur = useMemo(() => items[idx], [items, idx]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIdx((v) => Math.max(0, v - 1));
      if (e.key === "ArrowRight") {
        setIdx((v) => Math.min(items.length - 1, v + 1));
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, items.length, onClose]);

  if (!open) return null;

  function formatCaptionDateTime(value?: string | null) {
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

  const coverSelected = cur && isCurrentCover ? isCurrentCover(cur) : false;

  return (
    <div
      className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white rounded-xl overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <div className="text-sm font-semibold truncate">
            {cur?.original_filename ?? "Photo"}
          </div>
          <button
            type="button"
            className="text-sm px-2 py-1 rounded-md border hover:bg-slate-50"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="text-[11px] text-slate-600 truncate">
              <span className="font-medium">
                {cur?.uploaderLabel ?? "Unknown"}
              </span>
              {cur?.created_at
                ? ` - ${formatCaptionDateTime(cur.created_at)}`
                : ""}
            </div>

            <div className="flex items-center gap-2">
              {canSetCover && cur && onSetCover ? (
                <button
                  type="button"
                  className={`px-2 py-1 rounded-md text-[11px] border ${
                    coverSelected
                      ? "bg-amber-50 border-amber-300 text-amber-700"
                      : "hover:bg-slate-50"
                  }`}
                  onClick={() => void onSetCover(cur)}
                  disabled={settingCover}
                >
                  {coverSelected
                    ? "Current Cover"
                    : settingCover
                      ? "Saving..."
                      : "Set as Cover"}
                </button>
              ) : null}

              <button
                type="button"
                className="px-2 py-1 rounded-md border text-[11px] hover:bg-slate-50 disabled:opacity-50"
                disabled={idx <= 0}
                onClick={() => setIdx((v) => Math.max(0, v - 1))}
              >
                {"< Prev"}
              </button>
              <button
                type="button"
                className="px-2 py-1 rounded-md border text-[11px] hover:bg-slate-50 disabled:opacity-50"
                disabled={idx >= items.length - 1}
                onClick={() => setIdx((v) => Math.min(items.length - 1, v + 1))}
              >
                {"Next >"}
              </button>
            </div>
          </div>

          <div className="w-full bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
            {cur?.signedUrl ? (
              <img
                src={cur.signedUrl}
                alt={cur.original_filename ?? "Project photo"}
                className="max-h-[70vh] w-auto object-contain"
                decoding="async"
              />
            ) : (
              <div className="p-8 text-sm text-slate-600">Loading image...</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
