import { useRef } from "react";
import type { Employee as EmployeeT } from "./Column";
import type { AssignmentMobileViewProps } from "../../assignment/assignmentPageTypes";
import MobileProjectCard from "./MobileProjectCard";
import type { Project } from "../../assignment/types";
import { printAvailableColumn } from "./AvailableColumn";

export default function AssignmentMobileView({
  mobileMenuOpen,
  setMobileMenuOpen,
  mobileMenuBtnRef,
  mobileMenuPanelRef,
  mobileScrollRef,
  loading,
  errorMsg,
  searchText,
  setSearchText,
  searchPlaceholder,
  availableMode,
  handleToggleAvailableMode,
  handleSetAvailableMode,
  filteredProjects,
  employeesAvailable,
  inventoryAvailableList,
  inventoryAvailableGroups,
  equipmentCategories,
  employeeSections,
  materialSections,
  materialItems,
  materialColumns,
  employeeAssignedProjectsById,
  equipmentAssignedProjectsById,
  employeeColumns,
  inventoryColumns,
  employeeCountByProjectId,
  equipmentCountByProjectId,
  materialCountByProjectId,
  handleAddProjectClick,
  handleProjectDblClick,
  handleArchiveProject,
  archivingProjectId,
  canDeleteProjects,
  handleDeleteProject,
  handleEmployeeProjectDblClick,
  handleEquipmentDblClick,
  handleAddSection,
  handleEditSection,
  handleDeleteSection,
  handleAddEmployeeInSection,
  handleAddEquipmentInSection,
  handleAddMaterialInSection,
  handleMaterialQuantityChange,
  handleMaterialEdit,
  handleManageSection,
  handleManageMaterial,
  setShowLogs,
  loadLogs,
  handleLogout,
}: AssignmentMobileViewProps) {
  const lastTapRef = useRef<Record<string, number>>({});
  const handleDoubleTap = (key: string, action: () => void) => {
    const now = Date.now();
    const previous = lastTapRef.current[key] ?? 0;
    if (now - previous <= 350) {
      lastTapRef.current[key] = 0;
      action();
      return;
    }
    lastTapRef.current[key] = now;
  };

  const employeeGroups = (() => {
    const defaultGroups = ["PS", "FM", "OP", "PL", "WD", "LAB", "APP", "OTHER"];
    const labels: Record<string, string> = {
      PS: "PS",
      FM: "FM",
      OP: "OP",
      PL: "PL",
      WD: "WD",
      LAB: "LAB",
      APP: "Apprentice",
      OTHER: "Other",
    };
    const groups = new Map<string, EmployeeT[]>();
    for (const key of defaultGroups) groups.set(key, []);
    for (const section of employeeSections) groups.set(section.name, []);
    for (const emp of employeesAvailable) {
      const raw = String(
        (emp as any).primary_role ??
          (emp as any).role_code ??
          (emp as any).role ??
          "OTHER",
      ).trim();
      const key = defaultGroups.includes(raw.toUpperCase())
        ? raw.toUpperCase()
        : employeeSections.some(
              (section) =>
                section.name.trim().toLowerCase() === raw.toLowerCase(),
            )
          ? raw
          : "OTHER";
      groups.get(key)?.push(emp);
    }
    return [...groups.entries()]
      .map(([key, items]) => ({
        key,
        label: labels[key] ?? key,
        items,
      }))
      .filter((group) => group.items.length > 0 || !defaultGroups.includes(group.key));
  })();

  const equipmentGroups = (() => {
    const byName = new Map<string, any[]>();
    for (const group of inventoryAvailableGroups ?? []) {
      byName.set(group.category, group.items);
    }
    for (const category of equipmentCategories) {
      if (!byName.has(category.name)) byName.set(category.name, []);
    }
    return [...byName.entries()].map(([category, items]) => ({
      category,
      categoryId:
        equipmentCategories.find((c: any) => c.name === category)?.id ?? null,
      items,
    }));
  })();

  const materialGroups = materialSections.map((section) => ({
    section,
    items: materialItems.filter((item) => item.section_id === section.id),
  }));

  const activeSections =
    availableMode === "employees"
      ? employeeGroups
      : availableMode === "inventory"
        ? equipmentGroups
        : materialGroups;

  return (
    <>
      <div className="sticky top-0 z-40 bg-[#0a2a5e] text-white">
        <div className="px-3 pt-[calc(env(safe-area-inset-top)+10px)] pb-3">
          <div className="relative flex items-center justify-between gap-3">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
              aria-label={mobileMenuOpen ? "Close menu" : "Menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v: boolean) => !v)}
            >
              <span className="text-xl leading-none">
                {mobileMenuOpen ? "x" : "Menu"}
              </span>
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="truncate text-sm font-semibold">
                Employee / Equipment Inventory Assignments
              </div>
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
              aria-label="Add project"
              onClick={handleAddProjectClick}
            >
              +
            </button>

            {mobileMenuOpen && (
              <>
                <div className="fixed inset-0 z-40 bg-black/30" />
                <div
                  ref={mobileMenuPanelRef}
                  className="absolute left-0 top-[48px] z-50 w-[220px] overflow-hidden rounded-xl border border-white/10 bg-[#0a2a5e] shadow-xl"
                  role="menu"
                  aria-label="Assignment menu"
                >
                  <div className="border-b border-white/10 px-3 py-2 text-[12px] font-semibold text-white/90">
                    Options
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      className="w-full px-3 py-2 text-left text-sm text-white hover:bg-white/10"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setShowLogs((open: boolean) => {
                          const next = !open;
                          if (next) void loadLogs();
                          return next;
                        });
                      }}
                    >
                      Change logs
                    </button>

                    <div className="my-1 border-t border-white/10" />

                    <button
                      type="button"
                      role="menuitem"
                      className="w-full px-3 py-2 text-left text-sm text-white hover:bg-white/10"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void handleLogout();
                      }}
                    >
                      Log out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="sticky top-[74px] z-30 border-b bg-white px-3 py-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
            />
            {searchText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchText("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="Clear search"
                aria-label="Clear search"
              >
                x
              </button>
            )}
          </div>

          <div className="inline-flex max-w-[55vw] flex-shrink-0 overflow-x-auto rounded-full bg-slate-100 p-1 text-xs">
            <button
              type="button"
              className={
                "rounded-full px-3 py-1.5 whitespace-nowrap " +
                (availableMode === "employees"
                  ? "bg-white font-semibold text-slate-800 shadow-sm"
                  : "text-slate-500")
              }
              onClick={() => {
                if (availableMode !== "employees") {
                  handleSetAvailableMode("employees");
                }
              }}
            >
              Employees
            </button>

            <button
              type="button"
              className={
                "rounded-full px-3 py-1.5 whitespace-nowrap " +
                (availableMode === "inventory"
                  ? "bg-white font-semibold text-slate-800 shadow-sm"
                  : "text-slate-500")
              }
              onClick={() => {
                if (availableMode !== "inventory") {
                  handleSetAvailableMode("inventory");
                }
              }}
            >
              Equipment Inventory
            </button>

            <button
              type="button"
              className={
                "rounded-full px-3 py-1.5 whitespace-nowrap " +
                (availableMode === "materialInventory"
                  ? "bg-white font-semibold text-slate-800 shadow-sm"
                  : "text-slate-500")
              }
              onClick={() => {
                if (availableMode !== "materialInventory") {
                  handleSetAvailableMode("materialInventory");
                }
              }}
            >
              Material Inventory
            </button>

            <button
              type="button"
              className={
                "rounded-full px-3 py-1.5 whitespace-nowrap " +
                (availableMode === "projects"
                  ? "bg-white font-semibold text-slate-800 shadow-sm"
                  : "text-slate-500")
              }
              onClick={() => {
                if (availableMode !== "projects") {
                  handleSetAvailableMode("projects");
                }
              }}
            >
              Projects
            </button>
          </div>

          {availableMode !== "projects" && (
            <button
              type="button"
              className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              title={`Print ${
                availableMode === "employees"
                  ? "employees"
                  : availableMode === "inventory"
                    ? "equipment inventory"
                    : "material inventory"
              }`}
              aria-label={`Print ${
                availableMode === "employees"
                  ? "employees"
                  : availableMode === "inventory"
                    ? "equipment inventory"
                    : "material inventory"
              }`}
              onClick={() =>
                printAvailableColumn({
                  mode:
                    availableMode === "materialInventory"
                      ? "materialInventory"
                      : availableMode,
                  title:
                    availableMode === "employees"
                      ? "Employees"
                      : availableMode === "inventory"
                        ? "Equipment Inventory"
                        : "Material Inventory",
                  searchQuery: searchText,
                  employeesAvailable:
                    availableMode === "employees"
                      ? employeesAvailable
                      : availableMode === "inventory"
                        ? (inventoryAvailableList as any)
                        : [],
                  employeeAssignedProjectsById,
                  equipmentAssignedProjectsById,
                  inventoryGroups:
                    availableMode === "inventory"
                      ? (inventoryAvailableGroups as any)
                      : undefined,
                })
              }
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M6 9V2h12v7" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <path d="M6 14h12v8H6z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div
        ref={mobileScrollRef}
        className="flex-1 overflow-y-auto px-3 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
      >
        {loading && <div className="p-4 text-sm">Loading...</div>}

        {errorMsg && (
          <div className="mb-3 rounded-md border bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {!loading && (
          <div className="space-y-3">
            {availableMode !== "projects" && (
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b px-3 py-2">
                  <div className="text-sm font-semibold">
                    {availableMode === "employees"
                      ? "Employees"
                      : availableMode === "inventory"
                        ? "Equipment Inventory"
                        : "Material Inventory"}
                  </div>
                  <button
                    type="button"
                    className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700"
                    onClick={() => handleAddSection(availableMode)}
                  >
                    + Section
                  </button>
                </div>

                <div className="space-y-3 p-3">
                  {activeSections.map((group: any) => {
                    const key =
                      availableMode === "materialInventory"
                        ? group.section.id
                        : availableMode === "inventory"
                          ? group.category
                          : group.key;
                    const title =
                      availableMode === "materialInventory"
                        ? group.section.name
                        : availableMode === "inventory"
                          ? group.category
                          : group.label;
                    const items = group.items ?? [];

                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-slate-200 bg-slate-50"
                      >
                        <div
                          className="flex items-center justify-between border-b bg-slate-100 px-2 py-2 text-xs font-semibold text-slate-600"
                          onDoubleClick={() => {
                            const sectionId =
                              availableMode === "materialInventory"
                                ? group.section.id
                                : availableMode === "inventory"
                                  ? group.categoryId
                                  : employeeSections.find(
                                      (section) => section.name === title,
                                    )?.id;
                            handleManageSection(availableMode, {
                              id: sectionId ?? null,
                              name: title,
                              itemCount: items.length,
                            });
                          }}
                          onPointerUp={() => {
                            const sectionId =
                              availableMode === "materialInventory"
                                ? group.section.id
                                : availableMode === "inventory"
                                  ? group.categoryId
                                  : employeeSections.find(
                                      (section) => section.name === title,
                                    )?.id;
                            handleDoubleTap(`section:${availableMode}:${key}`, () =>
                              handleManageSection(availableMode, {
                                id: sectionId ?? null,
                                name: title,
                                itemCount: items.length,
                              }),
                            );
                          }}
                        >
                          <span>
                            {title}{" "}
                            <span className="ml-1 text-[10px] text-slate-400">
                              {items.length}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-sm font-semibold"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (availableMode === "employees") {
                                handleAddEmployeeInSection(title);
                              } else if (availableMode === "inventory") {
                                handleAddEquipmentInSection(title);
                              } else {
                                handleAddMaterialInSection(group.section.id);
                              }
                            }}
                          >
                            +
                          </button>
                        </div>

                        <div className="space-y-1 px-2 py-2">
                          {items.map((item: any) => (
                            <div
                              key={item.id}
                              className="flex items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                              onDoubleClick={() => {
                                if (availableMode === "materialInventory") {
                                  handleManageMaterial(item);
                                }
                              }}
                              onPointerUp={() => {
                                if (availableMode === "materialInventory") {
                                  handleDoubleTap(`material:${item.id}`, () =>
                                    handleManageMaterial(item),
                                  );
                                }
                              }}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {availableMode === "materialInventory"
                                  ? [item.name, item.unit]
                                      .map((part) => String(part ?? "").trim())
                                      .filter(Boolean)
                                      .join(" - ")
                                  : item.full_name}
                              </span>
                              {availableMode === "materialInventory" && (
                                <>
                                  <button
                                    type="button"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-slate-50 font-semibold"
                                    onPointerUp={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMaterialQuantityChange(
                                        item.id,
                                        Math.max(
                                          0,
                                          Number(item.quantity_on_hand ?? 0) - 1,
                                        ),
                                      );
                                    }}
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min="0"
                                    className="h-7 w-14 rounded border border-slate-300 px-1 text-center text-xs"
                                    value={Number(item.quantity_on_hand ?? 0)}
                                    onClick={(e) => e.stopPropagation()}
                                    onPointerUp={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      handleMaterialQuantityChange(
                                        item.id,
                                        Math.max(
                                          0,
                                          Math.floor(Number(e.target.value) || 0),
                                        ),
                                      )
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-slate-50 font-semibold"
                                    onPointerUp={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMaterialQuantityChange(
                                        item.id,
                                        Number(item.quantity_on_hand ?? 0) + 1,
                                      );
                                    }}
                                  >
                                    +
                                  </button>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {filteredProjects.length === 0 ? (
              <div className="rounded-md border bg-white p-4 text-sm text-slate-500">
                No matching projects found.
              </div>
            ) : (
              filteredProjects.map((p: Project) => {
                const assignedEmployees = (employeeColumns[p.id] ??
                  []) as EmployeeT[];
                const assignedEquipment = (inventoryColumns[p.id] ??
                  []) as any[];
                const assignedMaterials = (materialColumns[p.id] ?? []) as any[];

                return (
                  <MobileProjectCard
                    key={p.id}
                    project={p}
                    employeeCount={employeeCountByProjectId[p.id] ?? 0}
                    equipmentCount={equipmentCountByProjectId[p.id] ?? 0}
                    materialCount={materialCountByProjectId[p.id] ?? 0}
                    assignedEmployees={assignedEmployees}
                    assignedEquipment={assignedEquipment}
                    assignedMaterials={assignedMaterials}
                    onOpenProject={() => handleProjectDblClick(p)}
                    onArchiveProject={() => {
                      void handleArchiveProject(p.id);
                    }}
                    onDeleteProject={() => {
                      void handleDeleteProject(p.id);
                    }}
                    canDeleteProject={canDeleteProjects}
                    archivingProject={archivingProjectId === p.id}
                    onEmployeeTap={(emp) =>
                      handleEmployeeProjectDblClick(p.id, emp)
                    }
                    onEquipmentTap={(eq) =>
                      handleEquipmentDblClick(eq as unknown as EmployeeT)
                    }
                  />
                );
              })
            )}
          </div>
        )}
      </div>
    </>
  );
}
