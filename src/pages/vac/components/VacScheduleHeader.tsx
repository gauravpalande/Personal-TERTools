// src/pages/vac/VacScheduleHeader.tsx
import React from "react";

type Props = {
  isMobile: boolean;
  monthLabel: string;
  weekLabel: string;

  onPrevMonth: () => void;
  onNextMonth: () => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;

  onToggleLogs: () => void;
  onLogout: () => void;

  onSendSchedule: () => void;
  onDownloadSchedule: () => void;

  sendingSchedule: boolean;
  downloadingSchedule: boolean;
  loading: boolean;
};

export function VacScheduleHeader({
  isMobile,
  monthLabel,
  weekLabel,
  onPrevMonth,
  onNextMonth,
  onPrevWeek,
  onNextWeek,
  onToggleLogs,
  onLogout,
  onSendSchedule,
  onDownloadSchedule,
  sendingSchedule,
  downloadingSchedule,
  loading,
}: Props) {
  return (
    <div className="flex items-center justify-between mb-3 flex-shrink-0">
      <div>
        <h2 className="text-base md:text-lg font-semibold">
          Vac Division Schedule
        </h2>
        {!isMobile && (
          <p className="text-xs md:text-sm text-gray-600">
            Monthly view. Drag an employee onto a day to create a job. Drag
            equipment onto a job to assign. Use Job Details on the job card for
            work details.
          </p>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs md:text-sm">
        <div className="flex items-center gap-2">
          {isMobile ? (
            <>
              <button
                className="px-2 py-0.5 rounded-md border bg-white hover:bg-gray-50 text-[11px]"
                onClick={onPrevWeek}
              >
                {"<"}
              </button>
              <div className="font-medium text-[11px]">{weekLabel}</div>
              <button
                className="px-2 py-0.5 rounded-md border bg-white hover:bg-gray-50 text-[11px]"
                onClick={onNextWeek}
              >
                {">"}
              </button>
            </>
          ) : (
            <>
              <button
                className="px-2 py-1 rounded-md border bg-white hover:bg-gray-50"
                onClick={onPrevMonth}
              >
                {"< Previous month"}
              </button>
              <div className="font-medium">{monthLabel}</div>
              <button
                className="px-2 py-1 rounded-md border bg-white hover:bg-gray-50"
                onClick={onNextMonth}
              >
                {"Next month >"}
              </button>

              <button
                type="button"
                onClick={onSendSchedule}
                disabled={sendingSchedule || loading}
                className="px-3 py-1 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-medium disabled:opacity-60 hover:opacity-90"
              >
                {sendingSchedule ? "Sending..." : "Send Schedule"}
              </button>

              <button
                type="button"
                onClick={onDownloadSchedule}
                disabled={downloadingSchedule || loading}
                className="px-3 py-1 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-medium disabled:opacity-60 hover:opacity-90"
              >
                {downloadingSchedule ? "Downloading..." : "Download Schedule"}
              </button>
            </>
          )}
        </div>

        <button
          className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90"
          onClick={onToggleLogs}
        >
          Change logs
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90 whitespace-nowrap"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
