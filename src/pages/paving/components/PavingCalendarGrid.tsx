import React, { memo, useMemo } from "react";
import type { GridDay, JobsByDate, PavingJob } from "../types";
import { PavingCalendarDayCell } from "./PavingCalendarDayCell";
import { computeGridTemplateColumns } from "./pavingCalendarGridUtils";

type PavingCalendarGridProps = {
  weekdayLabels: string[];
  gridDays: GridDay[];
  jobsByDate: JobsByDate;
  todayISO: string;
  getJobDisplayName: (job: PavingJob) => string;
  onOpenCreateJob: (dateStr: string | null) => void;
  onOpenEditJob: (job: PavingJob) => void;
  onDeleteJob: (job: PavingJob) => void;
  onRepeatJob?: (job: PavingJob, sourceDate: string) => void;
  onForemanChange: (jobId: string, value: string) => void;
  onForemanBlur: (jobId: string, value: string) => void;
  onNotesChange: (jobId: string, value: string) => void;
  onNotesBlur: (jobId: string, value: string) => void;
  onJobDoneChange: (jobId: string, checked: boolean) => void;
  mode?: "paving" | "vac";
  hideForemanAndNotes?: boolean;
  onVacRemoveEmployee?: (jobId: string, employeeId: string) => void;
  onVacRemoveEquipment?: (jobId: string, equipmentId: string) => void;
};

/**
 * Calendar grid for paving and vac schedules.
 */
export const PavingCalendarGrid = memo(function PavingCalendarGrid({
  weekdayLabels,
  gridDays,
  jobsByDate,
  todayISO,
  getJobDisplayName,
  onOpenCreateJob,
  onOpenEditJob,
  onDeleteJob,
  onRepeatJob,
  onForemanChange,
  onForemanBlur,
  onNotesChange,
  onNotesBlur,
  onJobDoneChange,
  mode = "paving",
  hideForemanAndNotes = false,
  onVacRemoveEmployee,
  onVacRemoveEquipment,
}: PavingCalendarGridProps) {
  const gridTemplateColumns = useMemo(
    () => computeGridTemplateColumns(gridDays, jobsByDate),
    [gridDays, jobsByDate],
  );

  return (
    <section
      className="flex-1 h-full overflow-x-auto overflow-y-auto"
      role="grid"
      aria-label={`${mode === "vac" ? "Vacuum" : "Paving"} schedule calendar`}
    >
      <div className="min-w-full md:min-w-[840px] flex flex-col pb-2">
        <div className="grid gap-2" style={{ gridTemplateColumns }}>
          {weekdayLabels.map((label, index) => {
            const lower = label.toLowerCase();
            const isWeekendLabel =
              lower.startsWith("sat") || lower.startsWith("sun");

            return (
              <div
                key={`${label}-${index}`}
                role="columnheader"
                className={`text-center text-[10px] md:text-[11px] font-semibold ${
                  isWeekendLabel ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {label}
              </div>
            );
          })}
        </div>

        <div
          className="grid flex-1 gap-2"
          style={{
            gridTemplateColumns,
            gridAutoRows: "minmax(130px, auto)",
            alignItems: "start",
          }}
        >
          {gridDays.map((day) => (
            <PavingCalendarDayCell
              key={day.date.toISOString()}
              day={day}
              getJobDisplayName={getJobDisplayName}
              hideForemanAndNotes={hideForemanAndNotes}
              jobsByDate={jobsByDate}
              mode={mode}
              onDeleteJob={onDeleteJob}
              onForemanBlur={onForemanBlur}
              onForemanChange={onForemanChange}
              onJobDoneChange={onJobDoneChange}
              onNotesBlur={onNotesBlur}
              onNotesChange={onNotesChange}
              onOpenCreateJob={onOpenCreateJob}
              onOpenEditJob={onOpenEditJob}
              onRepeatJob={onRepeatJob}
              onVacRemoveEmployee={onVacRemoveEmployee}
              onVacRemoveEquipment={onVacRemoveEquipment}
              todayISO={todayISO}
            />
          ))}
        </div>
      </div>
    </section>
  );
});
