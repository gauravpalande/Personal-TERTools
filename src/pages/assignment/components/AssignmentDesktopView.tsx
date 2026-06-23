import { DragDropContext } from "@hello-pangea/dnd";
import {
  Column,
  type Employee as ColumnEmployee,
} from "./Column";
import { AvailableColumn } from "./AvailableColumn";
import { AssignmentHeader } from "./AssignmentHeader";
import { formatTimeToAmPm, normRole } from "../utils/assignmentHelpers";
import type { AssignmentDesktopViewProps } from "../../assignment/assignmentPageTypes";
import type { Project } from "../../assignment/types";

const MIN_LEFT_WIDTH = 220;
const MAX_LEFT_WIDTH = 600;

export default function AssignmentDesktopView({
  loading,
  errorMsg,
  leftPaneWidth,
  handleResizeMouseDown,
  availableMode,
  handleToggleAvailableMode,
  handleSetAvailableMode,
  searchText,
  setSearchText,
  searchPlaceholder,
  projectSearchText,
  setProjectSearchText,
  isSearching,
  selectedAvailableId,
  setSelectedAvailableId,
  importingExcel,
  triggerFilePicker,
  fileInputRef,
  handleImportAssignmentExcel,
  onDragEnd,
  employeesAvailable,
  inventoryAvailableList,
  inventoryAvailableGroups,
  employeeSections,
  materialSections,
  materialItems,
  employeeAssignedProjectsById,
  equipmentAssignedProjectsById,
  equipmentCategories,
  filteredProjects,
  columns,
  projectCaps,
  assignmentNotes,
  employeeCountByProjectId,
  equipmentCountByProjectId,
  materialCountByProjectId,
  handleAddProjectClick,
  handleProjectDblClick,
  handleArchiveProject,
  archivingProjectId,
  canDeleteProjects,
  handleDeleteProject,
  handleEmployeeDblClick,
  handleEmployeeProjectDblClick,
  handleEquipmentDblClick,
  setShowLogs,
  loadLogs,
  handleLogout,
  setAddEmployeeOpen,
  setAddEmployeeDefaultRole,
  setAddEquipmentOpen,
  setAddEquipmentDefaultCategoryId,
  handleAddSection,
  handleEditSection,
  handleDeleteSection,
  setAddMaterialOpen,
  setAddMaterialDefaultSectionId,
  handleMaterialQuantityChange,
  handleMaterialEdit,
  handleManageSection,
  handleManageMaterial,
}: AssignmentDesktopViewProps) {
  const columnMode = availableMode === "projects" ? "employees" : availableMode;
  const assignmentMode =
    columnMode === "materialInventory" ? "material" : columnMode;
  const equipmentGroups = (() => {
    const byName = new Map<string, any[]>();
    for (const group of inventoryAvailableGroups ?? []) {
      byName.set(group.category, group.items);
    }
    for (const category of equipmentCategories ?? []) {
      if (!byName.has(category.name)) byName.set(category.name, []);
    }
    return [...byName.entries()].map(([category, items]) => ({
      category,
      categoryId:
        equipmentCategories.find((c: any) => c.name === category)?.id ?? null,
      items,
    }));
  })();

  return (
    <div className="flex-1 flex flex-col px-3 pt-3 pb-3 overflow-hidden">
      <AssignmentHeader
        title="Employee / Equipment Inventory Assignments"
        searchText={searchText}
        searchPlaceholder={searchPlaceholder}
        onSearchChange={setSearchText}
        onClearSearch={() => setSearchText("")}
        projectSearchText={projectSearchText}
        onProjectSearchChange={setProjectSearchText}
        onClearProjectSearch={() => setProjectSearchText("")}
        isSearching={isSearching}
        selectedAvailableId={selectedAvailableId}
        importingExcel={importingExcel}
        onImportClick={triggerFilePicker}
        fileInputRef={fileInputRef}
        onFileChange={handleImportAssignmentExcel}
        onAddProject={handleAddProjectClick}
        onToggleLogs={() => {
          setShowLogs((open: boolean) => {
            const next = !open;
            if (next) void loadLogs();
            return next;
          });
        }}
        onLogout={handleLogout}
      />

      {loading && <div className="p-4 text-sm">Loading...</div>}

      {errorMsg && (
        <div className="p-4 mb-2 rounded-md border bg-red-50 text-red-700 text-sm">
          {errorMsg}
        </div>
      )}

      {!loading && (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="flex flex-1 overflow-hidden">
            <div
              className="h-full scroll-y-touch flex-shrink-0"
              style={{
                width: leftPaneWidth,
                minWidth: MIN_LEFT_WIDTH,
                maxWidth: MAX_LEFT_WIDTH,
              }}
            >
              <AvailableColumn
                mode={columnMode}
                title={
                  columnMode === "employees"
                    ? "Employees"
                    : columnMode === "inventory"
                      ? "Equipment Inventory"
                      : "Material Inventory"
                }
                searchQuery={searchText}
                selectedId={selectedAvailableId}
                onSelectItem={(id) => {
                  if (!isSearching) return;
                  setSelectedAvailableId(id);
                }}
                employeesAvailable={
                  columnMode === "employees"
                    ? employeesAvailable
                    : columnMode === "inventory"
                      ? (inventoryAvailableList as any)
                      : []
                }
                employeeSections={employeeSections}
                employeeAssignedProjectsById={employeeAssignedProjectsById}
                equipmentAssignedProjectsById={equipmentAssignedProjectsById}
                inventoryGroups={
                  columnMode === "inventory"
                    ? (equipmentGroups as any)
                    : undefined
                }
                materialSections={materialSections}
                materialItems={materialItems}
                onSetMode={handleSetAvailableMode}
                onAddSection={handleAddSection}
                onEditSection={handleEditSection}
                onDeleteSection={handleDeleteSection}
                onAddEmployee={({ role }) => {
                  if (role === "APP") {
                    setAddEmployeeDefaultRole("");
                    setAddEmployeeOpen(true);
                    return;
                  }
                  setAddEmployeeDefaultRole(role ?? "");
                  setAddEmployeeOpen(true);
                }}
                onAddEquipment={({ categoryName }) => {
                  const cat = equipmentCategories.find(
                    (c: any) => c.name === categoryName,
                  );
                  setAddEquipmentDefaultCategoryId(cat?.id ?? null);
                  setAddEquipmentOpen(true);
                }}
                onAddMaterial={({ sectionId }) => {
                  setAddMaterialDefaultSectionId(sectionId ?? null);
                  setAddMaterialOpen(true);
                }}
                onMaterialQuantityChange={handleMaterialQuantityChange}
                onMaterialEdit={handleMaterialEdit}
                onManageSection={handleManageSection}
                onManageMaterial={handleManageMaterial}
                onEmployeeDblClick={
                  columnMode === "employees"
                    ? handleEmployeeDblClick
                    : undefined
                }
                onEquipmentDblClick={
                  columnMode === "inventory"
                    ? handleEquipmentDblClick
                    : undefined
                }
              />
            </div>

            <div
              className="w-1 cursor-col-resize bg-slate-300 hover:bg-slate-400 flex-shrink-0"
              onMouseDown={handleResizeMouseDown}
              title="Drag to resize"
            />

            <section className="flex-1 h-full scroll-xy-touch pl-4">
              {isSearching && filteredProjects.length === 0 ? (
                <div className="p-4 text-sm text-slate-600">
                  No matching assignments found in projects for "{searchText}".
                </div>
              ) : (
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 content-start">
                  {filteredProjects.map((p: Project) => {
                    const items = (columns[p.id] ?? []) as ColumnEmployee[];

                    const roleCounts = items.reduce(
                      (acc: Record<string, number>, e: ColumnEmployee) => {
                        const r = normRole(
                          (e as any).role ??
                            (e as any)?.designation ??
                            (e as any)?.primary_role ??
                            (e as any)?.designation_raw,
                        );
                        acc[r] = (acc[r] ?? 0) + 1;
                        return acc;
                      },
                      {} as Record<string, number>,
                    );

                    return (
                      <Column
                        key={p.id}
                        id={p.id}
                        title={p.name}
                        subtitle={p.description ?? undefined}
                        items={items}
                        roleCaps={
                          assignmentMode === "employees"
                            ? (projectCaps[p.id] ?? {})
                            : {}
                        }
                        roleCounts={roleCounts}
                        mode={assignmentMode}
                        onEmployeeProjectDblClick={
                          assignmentMode === "employees"
                            ? (projectId, emp) =>
                                handleEmployeeProjectDblClick?.(projectId, emp)
                            : undefined
                        }
                        onEquipmentDblClick={
                          assignmentMode === "inventory"
                            ? handleEquipmentDblClick
                            : undefined
                        }
                        onSendSms={undefined}
                        sendingSms={false}
                        projectStartDate={p.start_date ?? null}
                        projectStartTime={formatTimeToAmPm(p.start_time)}
                        projectLocationAddress={p.location_address ?? null}
                        onProjectDblClick={() => handleProjectDblClick(p)}
                        onArchiveProject={() => {
                          void handleArchiveProject(p.id);
                        }}
                        archivingProject={archivingProjectId === p.id}
                        canDeleteProject={canDeleteProjects}
                        onDeleteProject={() => {
                          void handleDeleteProject(p.id);
                        }}
                        assignmentNotes={assignmentNotes}
                        employeeCount={employeeCountByProjectId[p.id] ?? 0}
                        equipmentCount={equipmentCountByProjectId[p.id] ?? 0}
                        materialCount={materialCountByProjectId[p.id] ?? 0}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </DragDropContext>
      )}
    </div>
  );
}
