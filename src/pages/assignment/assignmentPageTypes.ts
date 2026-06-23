import type { Dispatch, RefObject, SetStateAction, ChangeEvent, MouseEvent } from "react";
import type { Employee as ColumnEmployee } from "./components/Column";
import type {
  AssignmentInventorySection,
  AvailableMode,
  MaterialItem,
  Project,
} from "./types";

export type AssignmentMobileViewProps = {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>;
  mobileMenuBtnRef: RefObject<HTMLButtonElement>;
  mobileMenuPanelRef: RefObject<HTMLDivElement>;
  mobileScrollRef: RefObject<HTMLDivElement>;

  loading: boolean;
  errorMsg: string | null;

  searchText: string;
  setSearchText: (v: string) => void;
  searchPlaceholder: string;

  availableMode: AvailableMode;
  handleToggleAvailableMode: () => void;
  handleSetAvailableMode: (mode: AvailableMode) => void;

  filteredProjects: Project[];
  employeesAvailable: ColumnEmployee[];
  inventoryAvailableList: ColumnEmployee[];
  inventoryAvailableGroups: Array<{ category: string; items: any[] }> | undefined;
  equipmentCategories: any[];
  employeeSections: AssignmentInventorySection[];
  materialSections: AssignmentInventorySection[];
  materialItems: MaterialItem[];
  materialColumns: Record<string, any[]>;
  employeeAssignedProjectsById: Record<string, string[]>;
  equipmentAssignedProjectsById: Record<string, string[]>;
  employeeColumns: Record<string, ColumnEmployee[]>;
  inventoryColumns: Record<string, ColumnEmployee[]>;
  employeeCountByProjectId: Record<string, number>;
  equipmentCountByProjectId: Record<string, number>;
  materialCountByProjectId: Record<string, number>;

  handleAddProjectClick: () => void;
  handleProjectDblClick: (project: Project) => void;
  handleArchiveProject: (projectId: string) => Promise<void>;
  archivingProjectId: string | null;
  canDeleteProjects: boolean;
  handleDeleteProject: (projectId: string) => Promise<void>;
  handleEmployeeProjectDblClick: (projectId: string, emp: ColumnEmployee) => void;
  handleEquipmentDblClick: (emp: ColumnEmployee) => void;
  handleAddSection: (mode: AvailableMode) => void;
  handleEditSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  handleDeleteSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  handleAddEmployeeInSection: (sectionName: string) => void;
  handleAddEquipmentInSection: (categoryName: string) => void;
  handleAddMaterialInSection: (sectionId: string) => void;
  handleMaterialQuantityChange: (materialId: string, nextQuantity: number) => void;
  handleMaterialEdit: (material: MaterialItem) => void;
  handleManageSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  handleManageMaterial: (material: MaterialItem) => void;

  setShowLogs: Dispatch<SetStateAction<boolean>>;
  loadLogs: () => Promise<void>;
  handleLogout: () => Promise<void>;
};

export type AssignmentDesktopViewProps = {
  loading: boolean;
  errorMsg: string | null;

  leftPaneWidth: number;
  handleResizeMouseDown: (e: MouseEvent<HTMLDivElement>) => void;
  minLeftWidth: number;
  maxLeftWidth: number;

  availableMode: AvailableMode;
  handleToggleAvailableMode: () => void;
  handleSetAvailableMode: (mode: AvailableMode) => void;
  projectSearchText: string;
  setProjectSearchText: (v: string) => void;

  searchText: string;
  setSearchText: (v: string) => void;
  searchPlaceholder: string;
  isSearching: boolean;
  selectedAvailableId: string | null;
  setSelectedAvailableId: Dispatch<SetStateAction<string | null>>;

  importingExcel: boolean;
  triggerFilePicker: () => void;
  fileInputRef: RefObject<HTMLInputElement>;
  handleImportAssignmentExcel: (e: ChangeEvent<HTMLInputElement>) => void;

  onDragEnd: (result: any) => void;

  employeesAvailable: ColumnEmployee[];
  inventoryAvailableList: ColumnEmployee[];
  inventoryAvailableGroups: Array<{ category: string; items: any[] }> | undefined;
  employeeSections: AssignmentInventorySection[];
  materialSections: AssignmentInventorySection[];
  materialItems: MaterialItem[];
  materialColumns: Record<string, any[]>;

  employeeAssignedProjectsById: Record<string, string[]>;
  equipmentAssignedProjectsById: Record<string, string[]>;

  equipmentCategories: any[];

  filteredProjects: Project[];
  columns: Record<string, ColumnEmployee[]>;
  projectCaps: Record<string, Record<string, number>>;
  assignmentNotes: Record<string, string>;
  employeeCountByProjectId: Record<string, number>;
  equipmentCountByProjectId: Record<string, number>;
  materialCountByProjectId: Record<string, number>;

  handleAddProjectClick: () => void;
  handleProjectDblClick: (project: Project) => void;
  handleArchiveProject: (projectId: string) => Promise<void>;
  archivingProjectId: string | null;
  canDeleteProjects: boolean;
  handleDeleteProject: (projectId: string) => Promise<void>;

  handleEmployeeDblClick?: (emp: ColumnEmployee) => void;
  handleEmployeeProjectDblClick?: (projectId: string, emp: ColumnEmployee) => void;
  handleEquipmentDblClick?: (emp: ColumnEmployee) => void;

  setShowLogs: Dispatch<SetStateAction<boolean>>;
  loadLogs: () => Promise<void>;
  handleLogout: () => Promise<void>;

  setAddEmployeeOpen: Dispatch<SetStateAction<boolean>>;
  setAddEmployeeDefaultRole: Dispatch<SetStateAction<string>>;
  setAddEquipmentOpen: Dispatch<SetStateAction<boolean>>;
  setAddEquipmentDefaultCategoryId: Dispatch<SetStateAction<string | null>>;
  handleAddSection: (mode: AvailableMode) => void;
  handleEditSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  handleDeleteSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  setAddMaterialOpen: Dispatch<SetStateAction<boolean>>;
  setAddMaterialDefaultSectionId: Dispatch<SetStateAction<string | null>>;
  handleMaterialQuantityChange: (materialId: string, nextQuantity: number) => void;
  handleMaterialEdit: (material: MaterialItem) => void;
  handleManageSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  handleManageMaterial: (material: MaterialItem) => void;
};
