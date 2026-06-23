import React from "react";

type DayChip = {
  key: string; // stable key (e.g., YYYY-MM-DD)
  labelTop: string; // e.g., "Tu"
  labelBottom: string; // e.g., "28"
  isToday?: boolean;
  isSelected?: boolean;
  onClick: () => void;
};

type MobileScheduleShellProps = {
  title: string;

  monthLabel: string; // e.g. "Jul"
  onPrevMonth: () => void;
  onNextMonth: () => void;

  // optional top right actions (search/plus etc)
  topRight?: React.ReactNode;

  // optional left icon (hamburger/back etc)
  topLeft?: React.ReactNode;

  // week/day strip chips
  dayChips: DayChip[];

  // Optional "Agenda" action on the right of the date strip row
  rightOfDateStrip?: React.ReactNode;

  // Main agenda list area (your existing schedule list JSX goes here)
  children: React.ReactNode;

  // Optional bottom nav (if you already have one, pass it here; otherwise omit)
  bottomNav?: React.ReactNode;
};

export function MobileScheduleShell({
  title,
  monthLabel,
  onPrevMonth,
  onNextMonth,
  topLeft,
  topRight,
  dayChips,
  rightOfDateStrip,
  children,
  bottomNav,
}: MobileScheduleShellProps) {
  return (
    <div className="w-full">
      {/* MOBILE LAYOUT */}
      <div className="sm:hidden flex min-h-[100dvh] flex-col bg-white">
        {/* Top app bar */}
        <div className="sticky top-0 z-30 bg-[#0a2a5e] text-white">
          <div className="flex items-center gap-3 px-3 pt-[calc(env(safe-area-inset-top)+10px)] pb-3">
            <div className="flex items-center gap-2">
              {topLeft ?? (
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
                  aria-label="Menu"
                >
                  {/* simple hamburger */}
                  <span className="text-xl leading-none">Menu</span>
                </button>
              )}
            </div>

            <div className="flex-1">
              <div className="text-base font-semibold leading-tight">
                {title}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {topRight ?? (
                <>
                  <button
                    type="button"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
                    aria-label="Search"
                  >
                    Search
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
                    aria-label="Add"
                  >
                    +
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Month navigation + week strip row */}
        <div className="sticky top-[58px] z-20 bg-white border-b">
          {/* Month nav */}
          <div className="flex items-center gap-2 px-3 py-2">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-gray-50"
              onClick={onPrevMonth}
              aria-label="Previous month"
            >
              {"<-"}
            </button>

            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{monthLabel}</span>
            </div>

            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-gray-50"
              onClick={onNextMonth}
              aria-label="Next month"
            >
              {"->"}
            </button>

            <div className="flex-1" />

            <div className="text-sm text-slate-600">{rightOfDateStrip}</div>
          </div>

          {/* Week/day strip (scrollable horizontally like Outlook) */}
          <div className="px-2 pb-2">
            <div className="flex gap-2 overflow-x-auto [-webkit-overflow-scrolling:touch]">
              {dayChips.map((d) => {
                const selected = !!d.isSelected;
                const today = !!d.isToday;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={d.onClick}
                    className={[
                      "flex min-w-[54px] flex-col items-center justify-center rounded-lg border px-2 py-2",
                      selected
                        ? "border-[#0a2a5e] bg-[#0a2a5e] text-white"
                        : "border-gray-200 bg-white text-slate-800 hover:bg-gray-50",
                      today && !selected ? "ring-1 ring-blue-300" : "",
                    ].join(" ")}
                    aria-pressed={selected}
                  >
                    <div className="text-[11px] font-semibold opacity-80">
                      {d.labelTop}
                    </div>
                    <div className="text-sm font-bold leading-tight">
                      {d.labelBottom}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Agenda list area */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-0 pb-[calc(env(safe-area-inset-bottom)+72px)] [-webkit-overflow-scrolling:touch]">
          {children}
        </div>

        {/* Bottom nav */}
        {bottomNav ? (
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t bg-white pb-[env(safe-area-inset-bottom)]">
            {bottomNav}
          </div>
        ) : null}
      </div>

      {/* DESKTOP: render nothing here; your page keeps desktop layout as-is */}
    </div>
  );
}
