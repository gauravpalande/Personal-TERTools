// src/pages/vac/VacSchedulePage.tsx
import React, { useMemo, useState } from "react";
import { DragDropContext } from "@hello-pangea/dnd";
import { supabase } from "../../../supabaseClient";

import type { VacJob } from "../../vac/types";

import ChangeLogsDrawer from "../../shared/components/ChangeLogsDrawer";
import { PavingCalendarGrid } from "../../paving/components/PavingCalendarGrid";
import {
  CreateVacJobDialog,
  type VacJobEditPayload,
} from "./CreateVacJobDialog";
import { VacScheduleHeader } from "./VacScheduleHeader";
import { VacAssignmentsPanel } from "./VacAssignmentsPanel";
import { AddToVacAssignmentsModal } from "./AddToVacAssignmentsModal";

import { useVacSchedule, VAC_SCHEDULED_COLOR } from "../../vac/hooks/useVacSchedule";

type VacSchedulePageProps = {
  actor: string | null;
  setSubtitle?: (subtitle: string) => void;
};

export default function VacSchedulePage({ actor }: VacSchedulePageProps) {
  const vac = useVacSchedule(actor);

  // create / edit Vac job dialog state (kept in page)
  const [isCreateVacJobOpen, setIsCreateVacJobOpen] = useState(false);
  const [createVacJobDate, setCreateVacJobDate] = useState<string | null>(null);
  const [editingVacJob, setEditingVacJob] = useState<VacJob | null>(null);

  // OK: NEW: "+" flow state (select employee before creating job)
  const [isPlusEmployeeModalOpen, setIsPlusEmployeeModalOpen] = useState(false);
  const [plusTargetDate, setPlusTargetDate] = useState<string | null>(null);
  const [plusEmployeeQuery, setPlusEmployeeQuery] = useState("");
  const [selectedPlusEmployeeId, setSelectedPlusEmployeeId] =
    useState<string>("");

  const filteredPlusEmployees = useMemo(() => {
    const q = plusEmployeeQuery.trim().toLowerCase();
    if (!q) return vac.vacEmployees;
    return vac.vacEmployees.filter((e) => e.name.toLowerCase().includes(q));
  }, [plusEmployeeQuery, vac.vacEmployees]);

  const closePlusEmployeeModal = () => {
    setIsPlusEmployeeModalOpen(false);
    setPlusTargetDate(null);
    setPlusEmployeeQuery("");
    setSelectedPlusEmployeeId("");
  };

  const handleConfirmPlusCreate = async () => {
    if (!plusTargetDate || !selectedPlusEmployeeId) return;
    await vac.createVacJobForEmployeeOnDate(
      selectedPlusEmployeeId,
      plusTargetDate
    );
    closePlusEmployeeModal();
  };

  const handleLogout = async () => {
    try {
      localStorage.setItem(
        "ter_previousSessionAt",
        localStorage.getItem("ter_lastActivityAt") || ""
      );
      await supabase!.auth.signOut();
      window.location.reload();
    } catch (e) {
      console.error("[auth] logout failed", e);
      alert("Failed to log out. Please try again.");
    }
  };

  const handleVacJobSaved = (
    mode: "create" | "edit",
    job: VacJobEditPayload
  ) => {
    if (mode !== "create") return;
    void job;
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <VacScheduleHeader
        isMobile={vac.isMobile}
        monthLabel={vac.monthLabel}
        weekLabel={vac.weekLabel}
        onPrevMonth={vac.goPrevMonth}
        onNextMonth={vac.goNextMonth}
        onPrevWeek={vac.goPrevWeek}
        onNextWeek={vac.goNextWeek}
        onToggleLogs={() => {
          vac.logs.setShowLogs((open) => {
            const next = !open;
            if (next) void vac.logs.loadLogs();
            return next;
          });
        }}
        onLogout={handleLogout}
        onSendSchedule={vac.handleSendScheduleToForemen}
        onDownloadSchedule={vac.handleDownloadSchedule}
        sendingSchedule={vac.sendingSchedule}
        downloadingSchedule={vac.downloadingSchedule}
        loading={vac.loading}
      />

      {vac.sendScheduleError && (
        <div className="mb-2 rounded-md border bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
          {vac.sendScheduleError}
        </div>
      )}

      {vac.downloadScheduleError && (
        <div className="mb-2 rounded-md border bg-yellow-50 text-yellow-800 text-xs px-3 py-2">
          {vac.downloadScheduleError}
        </div>
      )}

      {vac.loading && <div className="p-4 text-sm">Loading Vac schedule...</div>}
      {vac.errorMsg && (
        <div className="p-4 mb-2 rounded-md border bg-red-50 text-red-700 text-sm">
          {vac.errorMsg}
        </div>
      )}

      {!vac.loading && (
        <DragDropContext onDragEnd={vac.onDragEnd}>
          <div className="flex flex-1 overflow-hidden">
            {/* LEFT COLUMN */}
            {!vac.isMobile && (
              <VacAssignmentsPanel
                width={vac.leftPanelWidth}
                isResizing={vac.isResizingLeft}
                onStartResize={vac.startResizeLeft}
                vacAssignMode={vac.vacAssignMode}
                setVacAssignMode={vac.setVacAssignMode}
                employees={vac.vacEmployees}
                equipment={vac.vacEquipment}
                employeeColors={vac.employeeColors}
                defaultColor={VAC_SCHEDULED_COLOR}
                onOpenAddPicker={vac.openAddPicker}
                onRemovePoolItem={vac.removeFromVacAssignments}
                onSetEmployeeColor={vac.setEmployeeColor}
              />
            )}

            <div className="flex-1 min-w-0 pl-4 overflow-hidden">
              <PavingCalendarGrid
                mode="vac"
                hideForemanAndNotes
                weekdayLabels={vac.weekdayLabels}
                gridDays={vac.gridDays}
                jobsByDate={vac.jobsByDate}
                todayISO={vac.todayISO}
                getJobDisplayName={vac.getJobDisplayName}
                // OK: UPDATED: "+" on day opens employee selection modal first
                onOpenCreateJob={(d) => {
                  if (!d) return;

                  // if no employees in pool, guide user
                  if (vac.vacEmployees.length === 0) {
                    alert(
                      "No employees in Vac Assignments. Add employees in the left panel first."
                    );
                    return;
                  }

                  setPlusTargetDate(d);
                  setIsPlusEmployeeModalOpen(true);
                }}
                onOpenEditJob={(job) => {
                  setEditingVacJob(job as VacJob);
                  setCreateVacJobDate((job as VacJob).scheduled_date ?? null);
                  setIsCreateVacJobOpen(true);
                }}
                onDeleteJob={vac.handleDeleteVacJob}
                onForemanChange={() => {}}
                onForemanBlur={() => {}}
                onNotesChange={vac.handleVacNotesChange}
                onNotesBlur={vac.handleVacNotesBlur}
                onJobDoneChange={vac.handleJobDoneChange}
                onVacRemoveEmployee={() => {}}
                onVacRemoveEquipment={vac.removeEquipmentFromJob}
              />
            </div>
          </div>

          {/* Add picker modal */}
          {!vac.isMobile && (
            <AddToVacAssignmentsModal
              open={vac.isAddPickerOpen}
              title={
                vac.vacAssignMode === "employees"
                  ? "Add existing employee"
                  : "Add existing equipment"
              }
              subtitle="Search and add to Vac Assignments list (left panel)."
              query={vac.pickerQuery}
              setQuery={vac.setPickerQuery}
              loading={vac.pickerLoading}
              error={vac.pickerError}
              results={vac.pickerResults}
              selectedId={vac.selectedAddId}
              setSelectedId={vac.setSelectedAddId}
              onSearch={() => vac.searchPicker(vac.pickerQuery)}
              onClose={vac.closeAddPicker}
              onAdd={vac.addSelectedToPool}
              addDisabled={!vac.selectedAddId}
            />
          )}

          {/* OK: NEW: Select employee before creating job */}
          {isPlusEmployeeModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
              <div className="w-[520px] max-w-[92vw] rounded-lg border bg-white shadow-xl">
                <div className="flex items-center justify-between px-4 py-3 border-b">
                  <div>
                    <div className="text-sm font-semibold">Create Vac job</div>
                    <div className="text-xs text-slate-600">
                      Select an employee for {plusTargetDate ?? ""} (job color
                      follows employee color).
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closePlusEmployeeModal}
                    className="px-2 py-1 rounded-md border bg-white hover:bg-gray-50 text-xs"
                  >
                    Close
                  </button>
                </div>

                <div className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <input
                      value={plusEmployeeQuery}
                      onChange={(e) => setPlusEmployeeQuery(e.target.value)}
                      placeholder="Search employee..."
                      className="flex-1 border rounded-md px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    />
                  </div>

                  <div className="mt-3">
                    <label className="text-xs text-slate-600">
                      Select employee:
                    </label>
                    <select
                      value={selectedPlusEmployeeId}
                      onChange={(e) =>
                        setSelectedPlusEmployeeId(e.target.value)
                      }
                      className="mt-1 w-full border rounded-md px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                    >
                      <option value="">
                        {filteredPlusEmployees.length === 0
                          ? "No matches"
                          : "Choose..."}
                      </option>
                      {filteredPlusEmployees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={closePlusEmployeeModal}
                      className="px-3 py-2 rounded-md border bg-white hover:bg-gray-50 text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmPlusCreate()}
                      disabled={!plusTargetDate || !selectedPlusEmployeeId}
                      className="px-3 py-2 rounded-md bg-[#0a2a5e] text-white text-sm disabled:opacity-60"
                    >
                      Create job
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DragDropContext>
      )}

      {/* Create/Edit dialog (still used for editing) */}
      <CreateVacJobDialog
        open={isCreateVacJobOpen}
        prefillDate={createVacJobDate}
        editingJob={
          editingVacJob
            ? {
                id: editingVacJob.id,
                project_id: (editingVacJob as any).project_id ?? null,
                job_date: editingVacJob.scheduled_date ?? null,
                division: (editingVacJob as any).division ?? null,
                location: (editingVacJob as any).location ?? null,
                description: (editingVacJob as any).description ?? null,
                status: (editingVacJob as any).status ?? null,
                project_name_snapshot:
                  editingVacJob.project_name_snapshot ?? null,
              }
            : null
        }
        onOpenChange={(open) => {
          setIsCreateVacJobOpen(open);
          if (!open) {
            setEditingVacJob(null);
            setCreateVacJobDate(null);
            void vac.loadData();
          }
        }}
        onSaved={handleVacJobSaved}
      />

      {/* Change logs */}
      <ChangeLogsDrawer
        open={vac.logs.showLogs}
        onClose={() => vac.logs.setShowLogs(false)}
        title="Vac change logs"
        logs={vac.logs.items}
        filterControl={
          <>
            <span>Vac job:</span>
            <select
              className="border rounded-md px-2 py-1 text-[11px] outline-none focus:ring focus:ring-blue-200"
              value={vac.logs.logFilterProjectName}
              onChange={(e) => vac.logs.setLogFilterProjectName(e.target.value)}
            >
              <option value="">All jobs</option>
              {vac.logs.projectNameOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </>
        }
      />
    </div>
  );
}
