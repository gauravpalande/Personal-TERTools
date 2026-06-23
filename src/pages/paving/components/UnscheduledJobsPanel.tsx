// pages/paving/components/UnscheduledJobsPanel.tsx
import { useEffect, useRef, useState } from "react";
import { Droppable, Draggable } from "@hello-pangea/dnd";
import type { PavingJob } from "../types";

type UnscheduledJobsPanelProps = {
  jobs: PavingJob[];
  getJobDisplayName: (job: PavingJob) => string;
  onCreateJob: () => void;

  /** Optional overrides so this panel can be reused for Vac jobs, etc. */
  title?: string;
  emptyMessage?: string;
  droppableId?: string;
  draggableType?: string;
  draggablePrefix?: string;
};

/**
 * Left-side panel: resizable list of incomplete & unscheduled jobs.
 * Originally built for paving jobs, but now configurable so it can be
 * reused for Vacuum jobs as well (custom title, DnD ids, etc.).
 */
export function UnscheduledJobsPanel({
  jobs,
  getJobDisplayName,
  onCreateJob,
  title = "Incomplete & unscheduled paving jobs",
  emptyMessage = "No unscheduled paving jobs.",
  droppableId = "paving-unassigned",
  draggableType = "PAVING_PROJECT",
  draggablePrefix = "paving-job:",
}: UnscheduledJobsPanelProps) {
  const MIN_UNSCHED_WIDTH = 220;
  const MAX_UNSCHED_WIDTH = 420;

  const [unschedWidth, setUnschedWidth] = useState<number>(320);
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(unschedWidth);

  const handleResizeStartMouse = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeStartXRef.current = e.clientX;
    resizeStartWidthRef.current = unschedWidth;
  };

  const handleResizeStartTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeStartXRef.current = touch.clientX;
    resizeStartWidthRef.current = unschedWidth;
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      let clientX: number | null = null;
      if ("touches" in e) {
        if (!e.touches[0]) return;
        clientX = e.touches[0].clientX;
        e.preventDefault();
      } else {
        clientX = e.clientX;
      }
      if (clientX == null) return;

      const delta = clientX - resizeStartXRef.current;
      const next = Math.min(
        MAX_UNSCHED_WIDTH,
        Math.max(MIN_UNSCHED_WIDTH, resizeStartWidthRef.current + delta),
      );
      setUnschedWidth(next);
    };

    const stop = () => {
      setIsResizing(false);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", stop);
    window.addEventListener("touchmove", handleMove, {
      passive: false,
    });
    window.addEventListener("touchend", stop);
    window.addEventListener("touchcancel", stop);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("touchcancel", stop);
    };
  }, [isResizing, MIN_UNSCHED_WIDTH, MAX_UNSCHED_WIDTH]);

  return (
    <aside
      className="flex-shrink-0 flex flex-col h-full min-h-0 border rounded-lg bg-white overflow-hidden relative"
      style={{ width: unschedWidth }}
    >
      <div className="px-3 py-2 border-b bg-gray-50 text-sm flex items-center justify-between gap-2">
        <span className="font-semibold min-w-0 truncate" title={title}>
          {title}
        </span>
        <button
          type="button"
          onClick={onCreateJob}
          className="
            inline-flex items-center justify-center
            w-7 h-7
            rounded-md
            border border-gray-300
            text-gray-700
            hover:bg-gray-50
            shadow-sm shrink-0
          "
        >
          <span className="text-lg leading-none">+</span>
        </button>
      </div>

      <Droppable droppableId={droppableId} type={draggableType}>
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="flex-1 overflow-y-auto p-3 space-y-2 text-sm"
          >
            {jobs.length === 0 && (
              <div className="text-xs text-gray-500">{emptyMessage}</div>
            )}

            {jobs.map((job, index) => {
              const jobName = getJobDisplayName(job);

              return (
                <Draggable
                  key={job.id}
                  draggableId={`${draggablePrefix}${job.id}`}
                  index={index}
                >
                  {(dragProvided) => (
                    <div
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      {...dragProvided.dragHandleProps}
                      className="min-w-0 rounded-md border bg-white px-2 py-1 text-xs md:text-sm shadow-sm hover:bg-gray-50 cursor-move"
                      title={jobName}
                    >
                      <div className="font-medium truncate">
                        {jobName}
                      </div>
                    </div>
                  )}
                </Draggable>
              );
            })}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {/* Resize handle - mouse + touch */}
      <div
        className="absolute top-0 right-0 h-full w-2 cursor-col-resize touch-none flex items-center justify-center"
        style={{ touchAction: "none" }}
        onMouseDown={handleResizeStartMouse}
        onTouchStart={handleResizeStartTouch}
      >
        <div className="h-10 w-[3px] rounded-full bg-gray-300" />
      </div>
    </aside>
  );
}
