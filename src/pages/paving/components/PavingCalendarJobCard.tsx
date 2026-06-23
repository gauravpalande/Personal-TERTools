import React from "react";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import type { PavingJob } from "../types";
import { DeleteIconButton } from "../../shared/components/DeleteIconButton";
import { PavingAutoGrowTextarea } from "./PavingAutoGrowTextarea";
import {
  parseNoteSections,
  serializeNoteSections,
  stopDndPointer,
  stopDndPropagation,
} from "./pavingCalendarGridUtils";

const DEFAULT_JOB_COLOR = "#0a2a5e";

type SimpleItem = { id: string; name: string };

type VacJobWithAssignments = PavingJob & {
  assignedEmployees?: SimpleItem[];
  assignedEquipment?: SimpleItem[];
};

type PavingCalendarJobCardProps = {
  getJobDisplayName: (job: PavingJob) => string;
  hideForemanAndNotes: boolean;
  index: number;
  isVac: boolean;
  job: PavingJob;
  onDeleteJob: (job: PavingJob) => void;
  onForemanBlur: (jobId: string, value: string) => void;
  onForemanChange: (jobId: string, value: string) => void;
  onJobDoneChange: (jobId: string, checked: boolean) => void;
  onNotesBlur: (jobId: string, value: string) => void;
  onNotesChange: (jobId: string, value: string) => void;
  onOpenEditJob: (job: PavingJob) => void;
  onRepeatJob?: (job: PavingJob, sourceDate: string) => void;
  onVacRemoveEmployee?: (jobId: string, employeeId: string) => void;
  onVacRemoveEquipment?: (jobId: string, equipmentId: string) => void;
};

/**
 * Draggable paving or vac job card rendered inside a day cell.
 */
export function PavingCalendarJobCard({
  getJobDisplayName,
  hideForemanAndNotes,
  index,
  isVac,
  job,
  onDeleteJob,
  onForemanBlur,
  onForemanChange,
  onJobDoneChange,
  onNotesBlur,
  onNotesChange,
  onOpenEditJob,
  onRepeatJob,
  onVacRemoveEmployee,
  onVacRemoveEquipment,
}: PavingCalendarJobCardProps) {
  const jobName = getJobDisplayName(job);
  const isDone = job.is_done;
  const isScheduled = !!job.scheduled_date;
  const jobColorHex = job.job_color_hex || DEFAULT_JOB_COLOR;
  const vacJob = job as VacJobWithAssignments;
  const assignedEmployees = vacJob.assignedEmployees ?? [];
  const assignedEquipment = vacJob.assignedEquipment ?? [];
  const noteSections = isVac ? parseNoteSections(job.project_notes) : [];

  const baseCardClasses =
    "relative rounded-md px-1.5 md:px-2 py-1.5 md:py-2 shadow-sm space-y-1 border";
  const doneCardClasses = "bg-gray-700 text-white border-gray-700";
  const unscheduledCardClasses = "bg-white border-gray-200";
  const scheduledCardClasses = "text-white";

  return (
    <Draggable draggableId={`paving-job:${job.id}`} index={index}>
      {(dragProvided) => {
        const baseStyle = dragProvided.draggableProps.style || {};
        const style =
          !isDone && isScheduled
            ? {
                ...baseStyle,
                backgroundColor: jobColorHex,
                borderColor: jobColorHex,
              }
            : baseStyle;

        return (
          <div
            ref={dragProvided.innerRef}
            {...dragProvided.draggableProps}
            {...dragProvided.dragHandleProps}
            className={`${baseCardClasses} ${
              isDone
                ? doneCardClasses
                : isScheduled
                  ? scheduledCardClasses
                  : unscheduledCardClasses
            }`}
            style={style}
            onDoubleClick={() => onOpenEditJob(job)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{jobName}</div>
              </div>

              {isScheduled ? (
                <div className="flex items-center gap-1">
                  {!isVac && onRepeatJob ? (
                    <button
                      type="button"
                      className="rounded-md border border-white/30 bg-white/15 px-2 py-1 text-[10px] md:text-[11px] text-white hover:bg-white/25"
                      title="Repeat job across multiple days"
                      onPointerDown={stopDndPointer}
                      onMouseDown={stopDndPointer}
                      onTouchStart={stopDndPointer}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (job.scheduled_date) {
                          onRepeatJob(job, job.scheduled_date);
                        }
                      }}
                    >
                      Repeat
                    </button>
                  ) : null}

                  <div
                    onPointerDown={stopDndPointer}
                    onMouseDown={stopDndPointer}
                    onTouchStart={stopDndPointer}
                  >
                    <DeleteIconButton
                      ariaLabel="Delete job"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onDeleteJob(job);
                      }}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {!isVac && !hideForemanAndNotes ? (
              <>
                <div className="space-y-1">
                  <label
                    className={`block text-[10px] md:text-[11px] ${
                      isDone || isScheduled ? "text-white/80" : "text-gray-600"
                    }`}
                  >
                    Foreman
                  </label>
                  <input
                    className="w-full rounded-md border px-1.5 md:px-2 py-1 text-[11px] md:text-xs outline-none focus:ring focus:ring-blue-200 bg-white text-gray-900"
                    placeholder="Enter foreman name"
                    value={job.foreman ?? ""}
                    onChange={(e) => onForemanChange(job.id, e.target.value)}
                    onBlur={(e) => onForemanBlur(job.id, e.target.value)}
                    onKeyDown={stopDndPropagation}
                    onPointerDown={stopDndPropagation}
                    onMouseDown={stopDndPropagation}
                    onTouchStart={stopDndPropagation}
                  />
                </div>

                <div className="space-y-1 mt-1">
                  <label
                    className={`block text-[10px] md:text-[11px] ${
                      isDone || isScheduled ? "text-white/80" : "text-gray-600"
                    }`}
                  >
                    Project Notes
                  </label>
                  <PavingAutoGrowTextarea
                    minRows={2}
                    value={job.project_notes ?? ""}
                    placeholder="Enter notes"
                    className="w-full rounded-md border px-1.5 md:px-2 py-1 text-[11px] md:text-xs outline-none focus:ring focus:ring-blue-200 bg-white text-gray-900 resize-none"
                    onChange={(value) => onNotesChange(job.id, value)}
                    onBlur={(value) => onNotesBlur(job.id, value)}
                    onKeyDown={stopDndPropagation}
                    onPointerDown={stopDndPropagation}
                    onMouseDown={stopDndPropagation}
                    onTouchStart={stopDndPropagation}
                  />
                </div>
              </>
            ) : null}

            {isVac ? (
              <div className="mt-2 space-y-2">
                <div className="rounded-md border border-dashed px-2 py-2 bg-white/10 border-white/30">
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-[10px] md:text-[11px] font-semibold text-white/90">
                      Job Details
                    </div>

                    <button
                      type="button"
                      className="text-white/90 hover:text-white text-[11px] px-2 py-0.5 rounded border border-white/30 bg-white/10"
                      onPointerDown={stopDndPointer}
                      onMouseDown={stopDndPointer}
                      onTouchStart={stopDndPointer}
                      onClick={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        onNotesChange(job.id, serializeNoteSections([...noteSections, ""]));
                      }}
                      title="Add a detail"
                    >
                      + Detail
                    </button>
                  </div>

                  <div className="space-y-2">
                    {noteSections.map((section, noteIndex) => (
                      <div key={`${job.id}-note-${noteIndex}`} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="text-[10px] text-white/80">
                            Detail {noteIndex + 1}
                          </div>

                          {noteSections.length > 1 ? (
                            <button
                              type="button"
                              className="text-white/80 hover:text-white text-xs"
                              onPointerDown={stopDndPointer}
                              onMouseDown={stopDndPointer}
                              onTouchStart={stopDndPointer}
                              onClick={(ev) => {
                                ev.preventDefault();
                                ev.stopPropagation();
                                const next = noteSections.filter(
                                  (_, idx) => idx !== noteIndex,
                                );
                                const serialized = serializeNoteSections(next);
                                onNotesChange(job.id, serialized);
                                onNotesBlur(job.id, serialized);
                              }}
                              title="Remove detail"
                            >
                              x
                            </button>
                          ) : null}
                        </div>

                        <textarea
                          rows={2}
                          className="w-full rounded-md border px-2 py-1 text-[11px] md:text-xs outline-none focus:ring focus:ring-blue-200 bg-white text-gray-900 resize-y"
                          placeholder="Enter details for this section..."
                          value={section}
                          onChange={(e) => {
                            const next = [...noteSections];
                            next[noteIndex] = e.target.value;
                            onNotesChange(job.id, serializeNoteSections(next));
                          }}
                          onBlur={() => {
                            const latest = serializeNoteSections(
                              parseNoteSections(job.project_notes),
                            );
                            onNotesBlur(job.id, latest);
                          }}
                          onKeyDown={stopDndPropagation}
                          onPointerDown={stopDndPropagation}
                          onMouseDown={stopDndPropagation}
                          onTouchStart={stopDndPropagation}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <Droppable droppableId={`vac-job-eq:${job.id}`} type="VAC_EQUIPMENT">
                  {(provided, snapshot) => {
                    const hasContent =
                      assignedEmployees.length > 0 || assignedEquipment.length > 0;
                    const showVisual = hasContent || snapshot.isDraggingOver;

                    return (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`rounded-md border border-dashed px-2 py-2 transition ${
                          snapshot.isDraggingOver
                            ? "bg-white/15 border-white/60"
                            : "bg-white/10 border-white/30"
                        } ${showVisual ? "opacity-100" : "opacity-0"} ${
                          showVisual ? "h-auto" : "h-8"
                        }`}
                      >
                        <div className="text-[10px] md:text-[11px] font-semibold text-white/90 mb-1">
                          Assignments
                        </div>

                        <div className="flex flex-col gap-1">
                          {assignedEmployees.map((employee) => (
                            <div
                              key={employee.id}
                              className="flex items-center justify-between gap-2 rounded-md bg-white/15 px-2 py-1"
                            >
                              <div className="truncate text-[11px] text-white/95">
                                {employee.name}
                              </div>
                              <button
                                type="button"
                                className="text-white/90 hover:text-white text-xs"
                                title="Remove"
                                onPointerDown={stopDndPointer}
                                onMouseDown={stopDndPointer}
                                onTouchStart={stopDndPointer}
                                onClick={(ev) => {
                                  ev.preventDefault();
                                  ev.stopPropagation();
                                  onVacRemoveEmployee?.(job.id, employee.id);
                                }}
                              >
                                x
                              </button>
                            </div>
                          ))}

                          {assignedEquipment.map((equipment) => (
                            <div
                              key={equipment.id}
                              className="flex items-center justify-between gap-2 rounded-md bg-white/15 px-2 py-1"
                            >
                              <div className="truncate text-[11px] text-white/95">
                                {equipment.name}
                              </div>
                              <button
                                type="button"
                                className="text-white/90 hover:text-white text-xs"
                                title="Remove"
                                onPointerDown={stopDndPointer}
                                onMouseDown={stopDndPointer}
                                onTouchStart={stopDndPointer}
                                onClick={(ev) => {
                                  ev.preventDefault();
                                  ev.stopPropagation();
                                  onVacRemoveEquipment?.(job.id, equipment.id);
                                }}
                              >
                                x
                              </button>
                            </div>
                          ))}
                        </div>

                        {provided.placeholder}
                      </div>
                    );
                  }}
                </Droppable>
              </div>
            ) : null}

            <label
              className={`flex items-center gap-1 text-[10px] md:text-[11px] mt-2 ${
                isDone || isScheduled ? "text-white/90" : "text-gray-700"
              }`}
              onPointerDown={stopDndPropagation}
              onMouseDown={stopDndPropagation}
              onTouchStart={stopDndPropagation}
            >
              <input
                type="checkbox"
                className="rounded border-gray-300"
                checked={job.is_done}
                onChange={(e) => onJobDoneChange(job.id, e.target.checked)}
                onKeyDown={stopDndPropagation}
                onPointerDown={stopDndPropagation}
                onMouseDown={stopDndPropagation}
                onTouchStart={stopDndPropagation}
              />
              <span className="truncate">Mark job as done</span>
            </label>
          </div>
        );
      }}
    </Draggable>
  );
}
