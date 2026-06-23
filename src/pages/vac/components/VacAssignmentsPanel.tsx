// src/pages/vac/VacAssignmentsPanel.tsx
import React from "react";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import { lightenHex } from "../utils/vacColor";

type SimpleItem = { id: string; name: string };
type SimpleEmployeeItem = SimpleItem & { color_hex?: string | null };

type Props = {
  width: number;
  isResizing: boolean;
  onStartResize: () => void;

  vacAssignMode: "employees" | "equipment";
  setVacAssignMode: (m: "employees" | "equipment") => void;

  employees: SimpleEmployeeItem[];
  equipment: SimpleItem[];

  employeeColors: Record<string, string>;
  defaultColor: string;

  onOpenAddPicker: () => void;
  onRemovePoolItem: (mode: "employees" | "equipment", id: string) => void;
  onSetEmployeeColor: (employeeId: string, colorHex: string) => void;
};

export function VacAssignmentsPanel({
  width,
  isResizing,
  onStartResize,
  vacAssignMode,
  setVacAssignMode,
  employees,
  equipment,
  employeeColors,
  defaultColor,
  onOpenAddPicker,
  onRemovePoolItem,
  onSetEmployeeColor,
}: Props) {
  const employeeCardStyles = (employeeId: string): React.CSSProperties => {
    const c = employeeColors[employeeId] ?? defaultColor;
    return { borderColor: c, backgroundColor: lightenHex(c, 0.86) };
  };

  return (
    <>
      <div className="flex-shrink-0 overflow-hidden" style={{ width }}>
        <div className="h-full w-full flex flex-col gap-4 overflow-hidden pr-4">
          <section className="w-full border rounded-lg bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b">
              <h3 className="text-sm font-semibold">Vac Assignments</h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenAddPicker}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md border bg-white hover:bg-gray-50 text-sm"
                  title={
                    vacAssignMode === "employees"
                      ? "Add employee"
                      : "Add equipment"
                  }
                  aria-label={
                    vacAssignMode === "employees"
                      ? "Add employee"
                      : "Add equipment"
                  }
                >
                  +
                </button>

                <div className="inline-flex text-xs rounded-full bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setVacAssignMode("employees")}
                    className={`px-3 py-1 rounded-full ${
                      vacAssignMode === "employees"
                        ? "bg-[#0a2a5e] text-white"
                        : "text-slate-600"
                    }`}
                  >
                    Employee
                  </button>
                  <button
                    type="button"
                    onClick={() => setVacAssignMode("equipment")}
                    className={`px-3 py-1 rounded-full ${
                      vacAssignMode === "equipment"
                        ? "bg-[#0a2a5e] text-white"
                        : "text-slate-600"
                    }`}
                  >
                    Equipment
                  </button>
                </div>
              </div>
            </div>

            <div className="px-3 py-2">
              {vacAssignMode === "employees" && (
                <Droppable
                  droppableId="vac-emp-pool"
                  type="VAC_EMPLOYEE"
                  isDropDisabled={true}
                >
                  {(p) => (
                    <div
                      ref={p.innerRef}
                      {...p.droppableProps}
                      className="flex flex-col gap-2"
                    >
                      {employees.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          No employees.
                        </div>
                      ) : (
                        employees.map((emp, idx) => {
                          const color = employeeColors[emp.id] ?? defaultColor;

                          return (
                            <Draggable
                              key={emp.id}
                              draggableId={`vac-emp:${emp.id}`}
                              index={idx}
                            >
                              {(dp) => (
                                <div
                                  ref={dp.innerRef}
                                  {...dp.draggableProps}
                                  className="flex items-center gap-2 px-3 py-2 rounded-md border text-xs w-full"
                                  style={{
                                    ...(dp.draggableProps.style ?? {}),
                                    ...employeeCardStyles(emp.id),
                                  }}
                                >
                                  <div
                                    {...dp.dragHandleProps}
                                    className="flex items-center gap-2 flex-1 min-w-0 cursor-move"
                                    title="Drag onto a calendar day to create a job OR onto a job to assign"
                                  >
                                    <span
                                      className="inline-block w-3 h-3 rounded-sm border"
                                      style={{
                                        backgroundColor: color,
                                        borderColor: color,
                                      }}
                                      title={color}
                                    />
                                    <span className="truncate">{emp.name}</span>
                                  </div>

                                  <input
                                    type="color"
                                    value={color}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      e.stopPropagation();
                                      onSetEmployeeColor(
                                        emp.id,
                                        e.target.value
                                      );
                                    }}
                                    className="w-7 h-7 p-0 border rounded cursor-pointer bg-white"
                                    title="Change employee color"
                                    aria-label="Change employee color"
                                  />

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRemovePoolItem("employees", emp.id);
                                    }}
                                    className="w-6 h-6 inline-flex items-center justify-center rounded-md border bg-white hover:bg-gray-50 text-[12px] text-slate-700"
                                    title="Remove from Vac Assignments"
                                    aria-label="Remove employee from Vac Assignments"
                                  >
                                    x
                                  </button>
                                </div>
                              )}
                            </Draggable>
                          );
                        })
                      )}

                      {p.placeholder}
                    </div>
                  )}
                </Droppable>
              )}

              {vacAssignMode === "equipment" && (
                <Droppable
                  droppableId="vac-eq-pool"
                  type="VAC_EQUIPMENT"
                  isDropDisabled={true}
                >
                  {(p) => (
                    <div
                      ref={p.innerRef}
                      {...p.droppableProps}
                      className="flex flex-col gap-2"
                    >
                      {equipment.map((eq, idx) => (
                        <Draggable
                          key={eq.id}
                          draggableId={`vac-eq:${eq.id}`}
                          index={idx}
                        >
                          {(dp) => (
                            <div
                              ref={dp.innerRef}
                              {...dp.draggableProps}
                              className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-100 border text-xs w-full"
                              style={dp.draggableProps.style}
                            >
                              <div
                                {...dp.dragHandleProps}
                                className="flex items-center gap-2 flex-1 min-w-0 cursor-move"
                              >
                                <span className="inline-block w-2 h-2 rounded-full bg-sky-500" />
                                <span className="truncate">{eq.name}</span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemovePoolItem("equipment", eq.id);
                                }}
                                className="w-6 h-6 inline-flex items-center justify-center rounded-md border bg-white hover:bg-gray-50 text-[12px] text-slate-700"
                                title="Remove from Vac Assignments"
                                aria-label="Remove equipment from Vac Assignments"
                              >
                                x
                              </button>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {p.placeholder}
                    </div>
                  )}
                </Droppable>
              )}
            </div>
          </section>
        </div>
      </div>

      <div
        className={`w-1.5 flex-shrink-0 cursor-col-resize ${
          isResizing ? "bg-blue-300" : "bg-transparent"
        } hover:bg-blue-200`}
        onMouseDown={(e) => {
          e.preventDefault();
          onStartResize();
        }}
        title="Drag to resize left panels"
      />
    </>
  );
}
