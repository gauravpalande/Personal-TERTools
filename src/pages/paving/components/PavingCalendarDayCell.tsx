import React from "react";
import { Droppable } from "@hello-pangea/dnd";
import type { GridDay, JobsByDate, PavingJob } from "../types";
import { PavingCalendarJobCard } from "./PavingCalendarJobCard";
import { toISODate } from "./pavingCalendarGridUtils";

type PavingCalendarDayCellProps = {
  day: GridDay;
  getJobDisplayName: (job: PavingJob) => string;
  hideForemanAndNotes: boolean;
  jobsByDate: JobsByDate;
  mode: "paving" | "vac";
  onDeleteJob: (job: PavingJob) => void;
  onForemanBlur: (jobId: string, value: string) => void;
  onForemanChange: (jobId: string, value: string) => void;
  onJobDoneChange: (jobId: string, checked: boolean) => void;
  onNotesBlur: (jobId: string, value: string) => void;
  onNotesChange: (jobId: string, value: string) => void;
  onOpenCreateJob: (dateStr: string | null) => void;
  onOpenEditJob: (job: PavingJob) => void;
  onRepeatJob?: (job: PavingJob, sourceDate: string) => void;
  onVacRemoveEmployee?: (jobId: string, employeeId: string) => void;
  onVacRemoveEquipment?: (jobId: string, equipmentId: string) => void;
  todayISO: string;
};

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest(
    'input, textarea, select, button, [contenteditable="true"], [role="button"]',
  );
}

/**
 * Single day cell inside the paving or vac calendar grid.
 */
export function PavingCalendarDayCell({
  day,
  getJobDisplayName,
  hideForemanAndNotes,
  jobsByDate,
  mode,
  onDeleteJob,
  onForemanBlur,
  onForemanChange,
  onJobDoneChange,
  onNotesBlur,
  onNotesChange,
  onOpenCreateJob,
  onOpenEditJob,
  onRepeatJob,
  onVacRemoveEmployee,
  onVacRemoveEquipment,
  todayISO,
}: PavingCalendarDayCellProps) {
  const dateStr = toISODate(day.date);
  const dayJobs = jobsByDate[dateStr] ?? [];
  const dayNum = day.date.getDate();
  const isToday = dateStr === todayISO;
  const dayOfWeek = day.date.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isVac = mode === "vac" || hideForemanAndNotes;

  return (
    <Droppable droppableId={`paving-day:${dateStr}`} type="PAVING_PROJECT">
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.droppableProps}
          role="gridcell"
          tabIndex={day.inMonth ? 0 : -1}
          aria-label={`${dateStr}, ${dayJobs.length} job${dayJobs.length === 1 ? "" : "s"}`}
          onKeyDown={(event) => {
            if (!day.inMonth) return;
            if (event.key !== "Enter" && event.key !== " ") return;
            if (isInteractiveTarget(event.target)) return;
            event.preventDefault();
            onOpenCreateJob(dateStr);
          }}
          className={`relative flex flex-col rounded-lg bg-white border transition-all duration-150 ${
            snapshot.isDraggingOver
              ? "ring-2 ring-blue-300 border-blue-300"
              : isToday
                ? "border-red-500"
                : "border-gray-200"
          }`}
          style={{ minHeight: 130 }}
        >
          {isVac ? (
            <Droppable droppableId={`vac-day-emp:${dateStr}`} type="VAC_EMPLOYEE">
              {(vacProvided, vacSnapshot) => (
                <div
                  ref={vacProvided.innerRef}
                  {...vacProvided.droppableProps}
                  className={`absolute inset-0 rounded-lg pointer-events-auto ${
                    vacSnapshot.isDraggingOver ? "ring-2 ring-blue-300" : ""
                  }`}
                >
                  {vacProvided.placeholder}
                </div>
              )}
            </Droppable>
          ) : null}

          <div
            className={`px-2 py-1 border-b flex items-center justify-between ${
              day.inMonth ? "bg-gray-50" : "bg-gray-100"
            }`}
            style={{ position: "relative", zIndex: 1 }}
          >
            <div className="flex items-center gap-1">
              <div className="text-[11px] md:text-xs font-semibold">{dayNum}</div>
            </div>

            <div className="flex items-center gap-1">
              {day.inMonth ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenCreateJob(dateStr)}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm"
                    aria-label={`Create job on ${dateStr}`}
                  >
                    <span className="text-sm leading-none">+</span>
                  </button>
                  <div className="text-[10px] text-gray-500 hidden md:block">
                    {dayJobs.length} job{dayJobs.length === 1 ? "" : "s"}
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div
            className="flex-1 p-1 md:p-2 space-y-1.5 md:space-y-2 text-[11px] md:text-sm overflow-visible"
            style={{ position: "relative", zIndex: 1 }}
          >
            {dayJobs.length === 0 && day.inMonth ? (
              <div className="text-[10px] md:text-[11px] text-gray-400 italic">
                {isWeekend
                  ? "Weekend. Drop here to schedule."
                  : isVac
                    ? "Drop an employee here to create a job."
                    : "Drop a job here to schedule."}
              </div>
            ) : null}

            {dayJobs.map((job, index) => (
              <PavingCalendarJobCard
                key={job.id}
                getJobDisplayName={getJobDisplayName}
                hideForemanAndNotes={hideForemanAndNotes}
                index={index}
                isVac={isVac}
                job={job}
                onDeleteJob={onDeleteJob}
                onForemanBlur={onForemanBlur}
                onForemanChange={onForemanChange}
                onJobDoneChange={onJobDoneChange}
                onNotesBlur={onNotesBlur}
                onNotesChange={onNotesChange}
                onOpenEditJob={onOpenEditJob}
                onRepeatJob={onRepeatJob}
                onVacRemoveEmployee={onVacRemoveEmployee}
                onVacRemoveEquipment={onVacRemoveEquipment}
              />
            ))}

            {provided.placeholder}
          </div>
        </div>
      )}
    </Droppable>
  );
}
