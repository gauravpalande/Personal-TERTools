import React from "react";

type CompanyCamPhotoModalStageProps = {
  alt: string;
  currentImageRenderUrl: string | null;
  imagePaneRef: React.RefObject<HTMLDivElement>;
  imageStyle: React.CSSProperties;
  index: number;
  itemCount: number;
  onNext: () => void;
  onPrev: () => void;
};

/**
 * Main image viewport with navigation controls for the CompanyCam modal.
 */
export function CompanyCamPhotoModalStage({
  alt,
  currentImageRenderUrl,
  imagePaneRef,
  imageStyle,
  index,
  itemCount,
  onNext,
  onPrev,
}: CompanyCamPhotoModalStageProps) {
  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        disabled={index <= 0}
        className="absolute left-4 top-1/2 z-20 h-12 w-12 -translate-y-1/2 rounded-full bg-white/90 text-2xl text-slate-700 shadow hover:bg-white disabled:opacity-40"
        aria-label="Previous photo"
      >
        {"<"}
      </button>

      <div
        ref={imagePaneRef}
        className="flex h-full w-full items-center justify-center overflow-auto p-4 sm:p-8"
      >
        {currentImageRenderUrl ? (
          <img
            src={currentImageRenderUrl}
            alt={alt}
            className="max-h-full max-w-full object-contain transition-transform duration-150"
            style={imageStyle}
            decoding="async"
          />
        ) : (
          <div className="p-8 text-sm text-slate-200">Loading image...</div>
        )}
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={index >= itemCount - 1}
        className="absolute right-4 top-1/2 z-20 h-12 w-12 -translate-y-1/2 rounded-full bg-white/90 text-2xl text-slate-700 shadow hover:bg-white disabled:opacity-40"
        aria-label="Next photo"
      >
        {">"}
      </button>
    </>
  );
}
