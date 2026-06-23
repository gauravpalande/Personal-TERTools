import { useEffect, useMemo, useState } from "react";
import { useViewportHeight } from "../../shared/hooks/useViewportHeight";
import { useIsMobile } from "../../shared/hooks/useIsMobile";
import { useResizableLeftPane } from "../../shared/hooks/useResizableLeftPane";
import { useCreateProjectFlow } from "../../shared/hooks/useCreateProjectFlow";
import { useProjectSms } from "../../assignment/hooks/useProjectSms";
import { useUnifiedLogs } from "../../assignment/hooks/useUnifiedLogs";

import ChangeLogsDrawer from "../../shared/components/ChangeLogsDrawer";
import { CreateProjectDialog } from "../../shared/components/CreateProjectDialog";
import { EditEmployeeModal } from "./EditEmployeeModal";
import { EditProjectModal } from "./EditProjectModal";
import { EditEquipmentModal } from "./EditEquipmentModal";
import { AddEquipmentModal } from "./AddEquipmentModal";
import { AddEmployeeModalInline } from "./AddEmployeeModalInline";
import { AddMaterialModal } from "./AddMaterialModal";
import { EditInventorySectionModal } from "./EditInventorySectionModal";

import type {
  AssignmentPageProps,
  AvailableMode,
  Project,
} from "../../assignment/types";
import { normalizeSearch } from "../../assignment/assignmentPageHelpers";
import { NotesModal } from "./NotesModal";
import { useAssignmentData } from "../../assignment/useAssignmentData";
import { useAssignmentDerived } from "../../assignment/useAssignmentDerived";
import { useAssignmentDnD } from "../../assignment/useAssignmentDnD";
import { useAssignmentExcelImport } from "../../assignment/useAssignmentExcelImport";
import { useAssignmentPageActions } from "../../assignment/useAssignmentPageActions";
import AssignmentMobileView from "./AssignmentMobileView";
import AssignmentDesktopView from "./AssignmentDesktopView";
import { usePmAccess } from "../../pm/hooks/usePmAccess";
import { supabase } from "../../../supabaseClient";

const MIN_LEFT_WIDTH = 220;
const MAX_LEFT_WIDTH = 600;
const LEFT_WIDTH_STORAGE_KEY = "assignment_left_pane_width";

type EditableSection = {
  id?: string | null;
  name: string;
  itemCount: number;
};

type ManagedSection = {
  mode: AvailableMode;
  section: EditableSection;
};

export default function AssignmentPage({ actor }: AssignmentPageProps) {
  useViewportHeight();

  const isMobileWidth = useIsMobile();
  const [isMobileLike, setIsMobileLike] = useState<boolean>(() => {
    if (typeof window === "undefined") return isMobileWidth;
    try {
      const coarse =
        window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches ??
        false;
      return isMobileWidth || coarse;
    } catch {
      return isMobileWidth;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia?.("(hover: none) and (pointer: coarse)");
    const update = () => {
      const coarse = mq?.matches ?? false;
      setIsMobileLike(isMobileWidth || coarse);
    };
    update();
    window.addEventListener("resize", update);
    mq?.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      mq?.removeEventListener?.("change", update);
    };
  }, [isMobileWidth]);

  const [availableMode, setAvailableMode] =
    useState<AvailableMode>("employees");
  const [searchText, setSearchText] = useState<string>("");
  const searchQ = useMemo(() => normalizeSearch(searchText), [searchText]);
  const isSearching = !!searchQ;
  const [projectSearchText, setProjectSearchText] = useState<string>("");
  const projectSearchQ = useMemo(
    () => normalizeSearch(projectSearchText),
    [projectSearchText],
  );
  const [selectedAvailableId, setSelectedAvailableId] = useState<string | null>(
    null,
  );

  useEffect(() => setSelectedAvailableId(null), [searchQ, availableMode]);
  useEffect(() => {
    if (!isSearching) setSelectedAvailableId(null);
  }, [isSearching]);

  useEffect(() => {
    if (!isMobileLike && availableMode === "projects") {
      setAvailableMode("employees");
    }
  }, [availableMode, isMobileLike]);

  const {
    employees,
    setEmployees,
    projects,
    setProjects,
    projectCaps,
    inventoryItems,
    setInventoryItems,
    equipmentCategories,
    setEquipmentCategories,
    assignmentSections,
    setAssignmentSections,
    materialItems,
    setMaterialItems,
    materialAllocations,
    setMaterialAllocations,
    projectAssignments,
    setProjectAssignments,
    assignmentNotes,
    setAssignmentNotes,
    loading,
    errorMsg,
    projById,
    empById,
    employeesAvailable,
    employeeColumns,
    inventoryColumns,
    materialColumns,
    getProjectName,
    safeLoadData,
  } = useAssignmentData();
  const pm = usePmAccess();
  const canDeleteProjects = pm.isAdmin;

  const boardMode: "employees" | "inventory" =
    availableMode === "inventory" || availableMode === "materialInventory"
      ? "inventory"
      : "employees";

  const {
    showLogs,
    setShowLogs,
    logFilterTargetId,
    setLogFilterTargetId,
    mergedLogItems,
    filterLabel,
    filterAllLabel,
    currentFilterOptions,
    loadLogs,
  } = useUnifiedLogs({ availableMode: boardMode, employees, inventoryItems });

  const {
    employeeAssignedProjectsById,
    equipmentAssignedProjectsById,
    employeeCountByProjectId,
    equipmentCountByProjectId,
    materialCountByProjectId,
    filteredProjects,
  } = useAssignmentDerived({
    availableMode,
    employees,
    projects,
    inventoryItems,
    materialAllocations,
    projectAssignments,
    projById,
    searchQ,
    isSearching,
    selectedAvailableId,
    projectSearchQ,
  });

  const { leftPaneWidth, handleResizeMouseDown } = useResizableLeftPane({
    storageKey: LEFT_WIDTH_STORAGE_KEY,
    minWidth: MIN_LEFT_WIDTH,
    maxWidth: MAX_LEFT_WIDTH,
    initialWidth: 320,
  });

  const {
    isOpen: isCreateProjectOpen,
    openCreateProject,
    handleComplete: handleCreateProjectComplete,
    handleCancel: handleCreateProjectCancel,
  } = useCreateProjectFlow();

  const [newProjectPavingNotes, setNewProjectPavingNotes] =
    useState<string>("");
  const [newProjectPavingColorHex, setNewProjectPavingColorHex] =
    useState<string>("#0a2a5e");
  const [addMaterialOpen, setAddMaterialOpen] = useState(false);
  const [addMaterialDefaultSectionId, setAddMaterialDefaultSectionId] =
    useState<string | null>(null);
  const [editingMaterial, setEditingMaterial] = useState<any | null>(null);
  const [editingSection, setEditingSection] = useState<ManagedSection | null>(
    null,
  );

  const employeeSections = useMemo(
    () =>
      assignmentSections.filter(
        (section) => section.section_type === "employees",
      ),
    [assignmentSections],
  );
  const materialSections = useMemo(
    () =>
      assignmentSections.filter(
        (section) => section.section_type === "material",
      ),
    [assignmentSections],
  );

  const actions = useAssignmentPageActions({
    actor,
    employees,
    setEmployees,
    projects,
    setProjects,
    inventoryItems,
    setInventoryItems,
    projectAssignments,
    setProjectAssignments,
    assignmentNotes,
    setAssignmentNotes,
    projById,
    empById,
    setLogFilterTargetId,
    setSelectedAvailableId,
    setAvailableMode,
    canDeleteProjects,
    safeLoadData,
  });

  const columns =
    boardMode === "employees"
      ? employeeColumns
      : availableMode === "materialInventory"
        ? materialColumns
        : inventoryColumns;

  const {
    fileInputRef,
    importingExcel,
    handleImportAssignmentExcel,
    triggerFilePicker,
  } = useAssignmentExcelImport({
    actor,
    availableMode: boardMode,
    employees,
    projects,
    projById,
    empById,
    safeLoadData,
    setEmployees,
    pushLog: () => {},
    persistLog: actions.persistLog,
  });

  const { onDragEnd } = useAssignmentDnD({
    actor,
    availableMode,
    projects,
    projectCaps,
    empById,
    employeeColumns,
    projectAssignments,
    setProjectAssignments,
    assignmentNotes,
    setAssignmentNotes,
    getProjectName,
    inventoryItems,
    setInventoryItems,
    materialItems,
    setMaterialItems,
    materialAllocations,
    setMaterialAllocations,
    pushLog: () => {},
    persistLog: actions.persistLog,
  });

  useProjectSms(boardMode, employeeColumns);

  const handleAddSection = async (mode: AvailableMode) => {
    const label =
      mode === "employees"
        ? "employee"
        : mode === "inventory"
          ? "equipment"
          : "material";
    const raw = window.prompt(`New ${label} section name`);
    const name = String(raw ?? "").trim();
    if (!name) return;

    try {
      if (mode === "inventory") {
        const { data, error } = await supabase
          .from("equipment_categories")
          .insert({ name })
          .select("*")
          .single();
        if (error) throw error;
        setEquipmentCategories((prev: any[]) =>
          [...prev, data].sort((a, b) =>
            String(a.name).localeCompare(String(b.name)),
          ),
        );
        return;
      }

      const sectionType =
        mode === "materialInventory" ? "material" : "employees";
      const { data, error } = await supabase
        .from("assignment_inventory_sections")
        .insert({ section_type: sectionType, name })
        .select("*")
        .single();
      if (error) throw error;
      setAssignmentSections((prev) =>
        [...prev, data].sort((a, b) =>
          `${a.section_type}:${a.name}`.localeCompare(
            `${b.section_type}:${b.name}`,
          ),
        ),
      );
    } catch (e: any) {
      alert(e?.message ?? `Failed to create ${label} section.`);
    }
  };

  const handleMaterialQuantityChange = async (
    materialId: string,
    nextQuantity: number,
  ) => {
    const quantity = Math.max(0, Math.floor(Number(nextQuantity) || 0));
    const previous = materialItems;
    setMaterialItems((prev) =>
      prev.map((item) =>
        item.id === materialId ? { ...item, quantity_on_hand: quantity } : item,
      ),
    );
    const { error } = await supabase
      .from("assignment_materials")
      .update({ quantity_on_hand: quantity })
      .eq("id", materialId);
    if (error) {
      setMaterialItems(previous);
      alert(error.message);
    }
  };

  const saveSectionName = async (
    mode: AvailableMode,
    section: EditableSection,
    nextName: string,
  ) => {
    if (!section.id) {
      throw new Error("This built-in section cannot be edited.");
    }

    if (mode === "inventory") {
      const { error } = await supabase
        .from("equipment_categories")
        .update({ name: nextName })
        .eq("id", section.id);
      if (error) throw error;
      setEquipmentCategories((prev: any[]) =>
        prev
          .map((cat) =>
            cat.id === section.id ? { ...cat, name: nextName } : cat,
          )
          .sort((a, b) => String(a.name).localeCompare(String(b.name))),
      );
      setInventoryItems((prev) =>
        prev.map((item) =>
          item.category_id === section.id
            ? { ...item, category_name: nextName, designation: nextName }
            : item,
        ),
      );
      return;
    }

    const { error } = await supabase
      .from("assignment_inventory_sections")
      .update({ name: nextName })
      .eq("id", section.id);
    if (error) throw error;
    if (mode === "employees") {
      const { error: employeesError } = await supabase
        .from("employees")
        .update({ role: nextName, primary_role: nextName })
        .eq("primary_role", section.name);
      if (employeesError) throw employeesError;
    }
    setAssignmentSections((prev) =>
      prev.map((s) => (s.id === section.id ? { ...s, name: nextName } : s)),
    );
    if (mode === "employees") {
      setEmployees((prev) =>
        prev.map((employee) =>
          employee.primary_role === section.name
            ? {
                ...employee,
                primary_role: nextName,
                role: nextName as any,
                role_code: nextName as any,
              }
            : employee,
        ),
      );
    }
  };

  const handleEditSection = async (
    mode: AvailableMode,
    section: EditableSection,
  ) => {
    const nextName = String(
      window.prompt("Section name", section.name) ?? "",
    ).trim();
    if (!nextName || nextName === section.name) return;

    try {
      await saveSectionName(mode, section, nextName);
    } catch (e: any) {
      alert(e?.message ?? "Failed to edit section.");
    }
  };

  const deleteSection = async (
    mode: AvailableMode,
    section: EditableSection,
  ) => {
    if (!section.id) {
      throw new Error("This built-in section cannot be deleted.");
    }
    if (section.itemCount > 0) {
      throw new Error("Move or delete all items in this section before deleting it.");
    }

    if (mode === "inventory") {
      const { error } = await supabase
        .from("equipment_categories")
        .delete()
        .eq("id", section.id);
      if (error) throw error;
      setEquipmentCategories((prev: any[]) =>
        prev.filter((cat) => cat.id !== section.id),
      );
      return;
    }

    const { error } = await supabase
      .from("assignment_inventory_sections")
      .delete()
      .eq("id", section.id);
    if (error) throw error;
    setAssignmentSections((prev) =>
      prev.filter((existing) => existing.id !== section.id),
    );
  };

  const handleDeleteSection = async (
    mode: AvailableMode,
    section: EditableSection,
  ) => {
    if (!window.confirm(`Delete section "${section.name}"?`)) return;

    try {
      await deleteSection(mode, section);
    } catch (e: any) {
      alert(e?.message ?? "Failed to delete section.");
    }
  };

  const handleManageSection = (
    mode: AvailableMode,
    section: EditableSection,
  ) => {
    if (!section.id) return;
    setEditingSection({ mode, section });
  };

  const handleManageMaterial = (material: any) => {
    setEditingMaterial(material);
    setAddMaterialDefaultSectionId(material.section_id);
    setAddMaterialOpen(true);
  };

  const onCreateProjectComplete = async (created: any) => {
    handleCreateProjectComplete(created);

    if (created?.id) {
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === created.id);
        return exists ? prev : [...prev, created as Project];
      });
    }

    try {
      const log = await actions.makeProjectLog({
        action: "PROJECT_CREATE",
        projectId: String(created?.id ?? ""),
        projectName: String(created?.name ?? "New Project"),
        after: created,
      });
      await actions.persistLog(log);
    } catch (e) {
      console.error("[project log] create failed", e);
      alert(
        `Project created, but log insert failed.\n\n${(e as any)?.message ?? e}`,
      );
    }
  };

  const searchPlaceholder =
    availableMode === "employees" ? "Search employee..." : "Search equipment...";

  const effectiveSearchPlaceholder =
    availableMode === "employees"
      ? "Search employee..."
      : availableMode === "inventory"
        ? "Search equipment..."
        : availableMode === "materialInventory"
          ? "Search material..."
        : "Search project...";

  return (
    <div className="flex flex-col bg-slate-100 h-full overflow-hidden">
      {isMobileLike ? (
        <AssignmentMobileView
          mobileMenuOpen={actions.mobileMenuOpen}
          setMobileMenuOpen={actions.setMobileMenuOpen}
          mobileMenuBtnRef={actions.mobileMenuBtnRef}
          mobileMenuPanelRef={actions.mobileMenuPanelRef}
          mobileScrollRef={actions.mobileScrollRef}
          loading={loading}
          errorMsg={errorMsg}
          searchText={searchText}
          setSearchText={setSearchText}
          searchPlaceholder={effectiveSearchPlaceholder}
          availableMode={availableMode}
          handleToggleAvailableMode={actions.handleToggleAvailableMode}
          handleSetAvailableMode={actions.handleSetAvailableMode}
          filteredProjects={filteredProjects}
          employeesAvailable={employeesAvailable as any}
          inventoryAvailableList={actions.inventoryAvailableList as any}
          inventoryAvailableGroups={actions.inventoryAvailableGroups as any}
          equipmentCategories={equipmentCategories}
          employeeSections={employeeSections}
          materialSections={materialSections}
          materialItems={materialItems}
          materialColumns={materialColumns}
          employeeAssignedProjectsById={employeeAssignedProjectsById}
          equipmentAssignedProjectsById={equipmentAssignedProjectsById}
          employeeColumns={employeeColumns}
          inventoryColumns={inventoryColumns}
          employeeCountByProjectId={employeeCountByProjectId}
          equipmentCountByProjectId={equipmentCountByProjectId}
          materialCountByProjectId={materialCountByProjectId}
          handleAddProjectClick={() =>
            actions.handleAddProjectClick(async () => {
              await openCreateProject();
            })
          }
          handleProjectDblClick={actions.handleProjectDblClick}
          handleArchiveProject={actions.handleArchiveProject}
          archivingProjectId={actions.archivingProjectId}
          canDeleteProjects={canDeleteProjects}
          handleDeleteProject={actions.handleDeleteProject}
          handleEmployeeProjectDblClick={actions.handleEmployeeProjectDblClick}
          handleEquipmentDblClick={actions.handleEquipmentDblClick}
          handleAddSection={handleAddSection}
          handleEditSection={handleEditSection}
          handleDeleteSection={handleDeleteSection}
          handleAddEmployeeInSection={(sectionName) => {
            actions.setAddEmployeeDefaultRole(sectionName);
            actions.setAddEmployeeOpen(true);
          }}
          handleAddEquipmentInSection={(categoryName) => {
            const cat = equipmentCategories.find(
              (c: any) => c.name === categoryName,
            );
            actions.setAddEquipmentDefaultCategoryId(cat?.id ?? null);
            actions.setAddEquipmentOpen(true);
          }}
          handleAddMaterialInSection={(sectionId) => {
            setAddMaterialDefaultSectionId(sectionId);
            setAddMaterialOpen(true);
          }}
          handleMaterialQuantityChange={handleMaterialQuantityChange}
          handleMaterialEdit={(material) => {
            setEditingMaterial(material);
            setAddMaterialDefaultSectionId(material.section_id);
            setAddMaterialOpen(true);
          }}
          handleManageSection={handleManageSection}
          handleManageMaterial={handleManageMaterial}
          setShowLogs={setShowLogs}
          loadLogs={loadLogs}
          handleLogout={actions.handleLogout}
        />
      ) : (
        <AssignmentDesktopView
          loading={loading}
          errorMsg={errorMsg}
          leftPaneWidth={leftPaneWidth}
          handleResizeMouseDown={handleResizeMouseDown}
          minLeftWidth={MIN_LEFT_WIDTH}
          maxLeftWidth={MAX_LEFT_WIDTH}
          availableMode={availableMode}
          handleToggleAvailableMode={actions.handleToggleAvailableMode}
          handleSetAvailableMode={actions.handleSetAvailableMode}
          searchText={searchText}
          setSearchText={setSearchText}
          searchPlaceholder={effectiveSearchPlaceholder}
          projectSearchText={projectSearchText}
          setProjectSearchText={setProjectSearchText}
          isSearching={isSearching}
          selectedAvailableId={selectedAvailableId}
          setSelectedAvailableId={setSelectedAvailableId}
          importingExcel={importingExcel}
          triggerFilePicker={triggerFilePicker}
          fileInputRef={fileInputRef}
          handleImportAssignmentExcel={handleImportAssignmentExcel}
          onDragEnd={onDragEnd}
          employeesAvailable={employeesAvailable as any}
          inventoryAvailableList={actions.inventoryAvailableList as any}
          inventoryAvailableGroups={actions.inventoryAvailableGroups as any}
          employeeSections={employeeSections}
          materialSections={materialSections}
          materialItems={materialItems}
          materialColumns={materialColumns}
          employeeAssignedProjectsById={employeeAssignedProjectsById}
          equipmentAssignedProjectsById={equipmentAssignedProjectsById}
          equipmentCategories={equipmentCategories}
          filteredProjects={filteredProjects}
          columns={columns as any}
          projectCaps={projectCaps as any}
          assignmentNotes={assignmentNotes}
          employeeCountByProjectId={employeeCountByProjectId}
          equipmentCountByProjectId={equipmentCountByProjectId}
          materialCountByProjectId={materialCountByProjectId}
          handleAddProjectClick={() =>
            actions.handleAddProjectClick(async () => {
              await openCreateProject();
            })
          }
          handleProjectDblClick={actions.handleProjectDblClick}
          handleArchiveProject={actions.handleArchiveProject}
          archivingProjectId={actions.archivingProjectId}
          canDeleteProjects={canDeleteProjects}
          handleDeleteProject={actions.handleDeleteProject}
          handleEmployeeDblClick={actions.handleEmployeeDblClick}
          handleEmployeeProjectDblClick={actions.handleEmployeeProjectDblClick}
          handleEquipmentDblClick={actions.handleEquipmentDblClick}
          setShowLogs={setShowLogs}
          loadLogs={loadLogs}
          handleLogout={actions.handleLogout}
          setAddEmployeeOpen={actions.setAddEmployeeOpen}
          setAddEmployeeDefaultRole={actions.setAddEmployeeDefaultRole}
          setAddEquipmentOpen={actions.setAddEquipmentOpen}
          setAddEquipmentDefaultCategoryId={
            actions.setAddEquipmentDefaultCategoryId
          }
          handleAddSection={handleAddSection}
          handleEditSection={handleEditSection}
          handleDeleteSection={handleDeleteSection}
          setAddMaterialOpen={setAddMaterialOpen}
          setAddMaterialDefaultSectionId={setAddMaterialDefaultSectionId}
          handleMaterialQuantityChange={handleMaterialQuantityChange}
          handleMaterialEdit={(material) => {
            setEditingMaterial(material);
            setAddMaterialDefaultSectionId(material.section_id);
            setAddMaterialOpen(true);
          }}
          handleManageSection={handleManageSection}
          handleManageMaterial={handleManageMaterial}
        />
      )}

      <ChangeLogsDrawer
        open={showLogs}
        onClose={() => setShowLogs(false)}
        title="Change logs (Assignments + Edits)"
        logs={mergedLogItems}
        filterControl={
          <>
            <span>{filterLabel}</span>
            <select
              className="border rounded-md px-2 py-1 text-[11px] outline-none focus:ring focus:ring-blue-200"
              value={logFilterTargetId}
              onChange={(e) => setLogFilterTargetId(e.target.value)}
            >
              <option value="__all__">{filterAllLabel}</option>
              {currentFilterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      <CreateProjectDialog
        open={isCreateProjectOpen}
        onComplete={onCreateProjectComplete}
        onCancel={handleCreateProjectCancel}
        pavingJobNotes={newProjectPavingNotes}
        onPavingJobNotesChange={setNewProjectPavingNotes}
        pavingJobColorHex={newProjectPavingColorHex}
        onPavingJobColorChange={setNewProjectPavingColorHex}
      />

      <EditProjectModal
        open={!!actions.editingProject}
        project={actions.editingProject}
        onClose={() => actions.setEditingProject(null)}
        onUpdated={(u) => {
          void actions.handleProjectUpdated(u);
        }}
        onDeleted={(projectId: string) => {
          actions.handleProjectDeleted(projectId);
        }}
      />

      <EditEmployeeModal
        open={!!actions.editingEmployee}
        employee={actions.editingEmployee}
        onClose={() => actions.setEditingEmployee(null)}
        onUpdated={actions.handleEmployeeUpdated}
        onDeleted={(employeeId: string) => {
          actions.handleEmployeeDeleted(employeeId);
        }}
      />

      <EditEquipmentModal
        open={!!actions.editingEquipment}
        equipment={actions.editingEquipment}
        onClose={() => actions.setEditingEquipment(null)}
        onUpdated={actions.handleEquipmentUpdated}
        onDeleted={(equipmentId: string) => {
          actions.handleEquipmentDeleted(equipmentId);
        }}
        categories={equipmentCategories}
      />

      <AddEmployeeModalInline
        open={actions.addEmployeeOpen}
        defaultRole={actions.addEmployeeDefaultRole}
        onClose={() => actions.setAddEmployeeOpen(false)}
        onCreated={actions.handleEmployeeCreated}
      />

      <AddEquipmentModal
        open={actions.addEquipmentOpen}
        categories={equipmentCategories}
        defaultCategoryId={actions.addEquipmentDefaultCategoryId}
        onClose={() => actions.setAddEquipmentOpen(false)}
        onCreated={actions.handleEquipmentCreated}
      />

      <AddMaterialModal
        open={addMaterialOpen}
        sections={materialSections}
        defaultSectionId={addMaterialDefaultSectionId}
        material={editingMaterial}
        onClose={() => {
          setAddMaterialOpen(false);
          setEditingMaterial(null);
        }}
        onCreated={(material) => setMaterialItems((prev) => [material, ...prev])}
        onUpdated={(material) =>
          setMaterialItems((prev) =>
            prev.map((item) => (item.id === material.id ? material : item)),
          )
        }
        onDeleted={(materialId) => {
          setMaterialItems((prev) =>
            prev.filter((item) => item.id !== materialId),
          );
          setMaterialAllocations((prev) =>
            prev.filter((row) => row.material_id !== materialId),
          );
        }}
      />

      <EditInventorySectionModal
        open={!!editingSection}
        mode={editingSection?.mode ?? "employees"}
        section={editingSection?.section ?? null}
        onClose={() => setEditingSection(null)}
        onSave={async (name) => {
          if (!editingSection) return;
          await saveSectionName(
            editingSection.mode,
            editingSection.section,
            name,
          );
        }}
        onDelete={async () => {
          if (!editingSection) return;
          await deleteSection(editingSection.mode, editingSection.section);
        }}
      />

      <NotesModal
        state={actions.notesModal}
        setState={actions.setNotesModal}
        onSave={actions.saveNotesModal}
      />
    </div>
  );
}
