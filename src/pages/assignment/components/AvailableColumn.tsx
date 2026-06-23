import React, { useMemo } from "react";
import { Droppable, Draggable } from "@hello-pangea/dnd";
import type { Employee } from "./Column";
import {
  getEquipmentId,
  normalizeSearch,
} from "../../assignment/assignmentPageHelpers";
import { buildEquipmentLabel } from "../utils/assignmentHelpers";
import type { AssignmentInventorySection, MaterialItem } from "../types";

type AvailableMode = "employees" | "inventory" | "materialInventory";

export type InventoryGroup<Item = Employee> = {
  category: string;
  categoryId?: string | null;
  items: Item[];
};

type AvailableColumnProps = {
  mode: AvailableMode;
  title: string;
  searchQuery?: string;
  selectedId?: string | null;
  onSelectItem?: (id: string) => void;
  employeesAvailable: Employee[];
  employeeSections?: AssignmentInventorySection[];
  employeeAssignedProjectsById?: Record<string, string[]>;
  equipmentAssignedProjectsById?: Record<string, string[]>;
  inventoryGroups?: InventoryGroup[];
  materialSections?: AssignmentInventorySection[];
  materialItems?: MaterialItem[];
  onSetMode: (mode: AvailableMode) => void;
  onAddSection: (mode: AvailableMode) => void;
  onEditSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  onDeleteSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  onAddEmployee: (opts: { role?: string | null }) => void;
  onAddEquipment: (opts: { categoryName?: string | null }) => void;
  onAddMaterial: (opts: { sectionId?: string | null }) => void;
  onMaterialQuantityChange: (materialId: string, nextQuantity: number) => void;
  onMaterialEdit: (material: MaterialItem) => void;
  onManageSection: (
    mode: AvailableMode,
    section: { id?: string | null; name: string; itemCount: number },
  ) => void;
  onManageMaterial: (material: MaterialItem) => void;
  onEmployeeDblClick?: (emp: Employee) => void;
  onEquipmentDblClick?: (emp: Employee) => void;
};

type RoleGroup = {
  key: string;
  label: string;
  items: Employee[];
};

type PrintableAvailableSection = {
  title: string;
  rows: string[];
};

type PrintableAvailableColumnArgs = {
  mode: AvailableMode;
  title?: string;
  searchQuery?: string;
  employeesAvailable: Employee[];
  employeeAssignedProjectsById?: Record<string, string[]>;
  equipmentAssignedProjectsById?: Record<string, string[]>;
  inventoryGroups?: InventoryGroup[];
  materialSections?: AssignmentInventorySection[];
  materialItems?: MaterialItem[];
};

function PrintIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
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
  );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getRoleBucketKey(roleRaw: string | null | undefined): string {
  const raw = (roleRaw ?? "").trim();
  if (!raw) return "OTHER";

  const upper = raw.toUpperCase();

  if (upper === "APP" || upper.includes("APPRENTICE")) return "APP";
  if (upper.startsWith("PS")) return "PS";
  if (upper.startsWith("FM")) return "FM";
  if (upper.startsWith("OP")) return "OP";
  if (upper.startsWith("PL")) return "PL";
  if (upper.startsWith("WD")) return "WD";
  if (upper.startsWith("LAB")) return "LAB";

  if (upper === "SUPERINTENDENT") return "PS";
  if (upper === "LABORER / FOREMAN") return "FM";
  if (upper === "OPERATING ENGINEER") return "OP";
  if (upper === "OPERATING ENGINEER FOREMAN") return "FM";
  if (upper === "PIPE LAYER") return "PL";
  if (upper === "WELDER") return "WD";
  if (upper === "LABORER") return "LAB";
  if (upper === "TEAMSTER / DRIVER") return "OP";
  if (upper === "VAC TRUCK DRIVER") return "OP";
  if (upper === "MECHANIC (YARD)") return "OP";

  return "OTHER";
}

function getRoleLabel(key: string): string {
  switch (key) {
    case "PS":
      return "PS";
    case "FM":
      return "FM";
    case "OP":
      return "OP";
    case "PL":
      return "PL";
    case "WD":
      return "WD";
    case "LAB":
      return "LAB";
    case "APP":
      return "Apprentice";
    default:
      return "Other";
  }
}

function normalizeSectionName(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

function getEmployeeSectionName(emp: Employee): string {
  const raw =
    (emp as any).primary_role ??
    (emp as any).role_code ??
    (emp as any).role ??
    (emp as any).designation ??
    "OTHER";
  const key = getRoleBucketKey(raw);
  if (key !== "OTHER") return getRoleLabel(key);
  return String(raw ?? "Other").trim() || "Other";
}

const natCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function getEquipmentSortKey(it: Employee): string {
  const eqptNo = (it as any).eqpt_no;
  if (eqptNo && typeof eqptNo === "string") return eqptNo.trim();

  const alt = String((it as any).full_name ?? "").trim();
  return alt || "";
}

function employeeMatches(emp: Employee, q: string) {
  if (!q) return true;
  const name = String(emp.full_name ?? "").toLowerCase();
  const role = String((emp as any).role ?? (emp as any).designation ?? "")
    .toLowerCase()
    .trim();
  return `${name} ${role}`.includes(q);
}

function equipmentMatches(it: Employee, q: string) {
  if (!q) return true;

  const parts = [
    (it as any).eqpt_no,
    (it as any).make,
    (it as any).model,
    (it as any).category_name,
    (it as any).designation,
    (it as any).vin,
    (it as any).serial_number,
    (it as any).license,
    (it as any).crew,
    (it as any).dashcams,
    (it as any).full_name,
  ]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return parts.includes(q);
}

function formatEmployeeAvailableLabel(
  emp: Employee,
  employeeAssignedProjectsById?: Record<string, string[]>,
) {
  const base = emp.full_name ?? "";
  const names = employeeAssignedProjectsById?.[emp.id];
  const list: string[] = Array.isArray(names) ? names : [];
  return list.length ? `${base} @ ${list.join(" ; ")}` : base;
}

function pickOperatorName(it: Employee): string | null {
  const crew = String((it as any).crew ?? "").trim();
  if (crew) return crew;

  const dash = String((it as any).dashcams ?? "").trim();
  return dash || null;
}

function formatEquipmentAvailableLabel(
  it: Employee,
  equipmentAssignedProjectsById?: Record<string, string[]>,
) {
  const base = buildEquipmentLabel({
    eqpt_no: (it as any).eqpt_no ?? null,
    make: (it as any).make ?? null,
    model: (it as any).model ?? null,
    category_name: (it as any).category_name ?? (it as any).designation ?? null,
  });

  const eid = getEquipmentId(it);
  const namesMaybe = eid ? equipmentAssignedProjectsById?.[eid] : undefined;
  const list: string[] = Array.isArray(namesMaybe) ? namesMaybe : [];
  const projectPart = list.length ? ` @ ${list.join(" ; ")}` : "";

  const operator = pickOperatorName(it);
  const operatorPart = operator ? ` Operated By ${operator}` : "";

  return `${base}${projectPart}${operatorPart}`;
}

export function buildPrintableAvailableSections({
  mode,
  searchQuery,
  employeesAvailable,
  employeeAssignedProjectsById,
  equipmentAssignedProjectsById,
  inventoryGroups,
  materialSections,
  materialItems,
}: PrintableAvailableColumnArgs): PrintableAvailableSection[] {
  const q = normalizeSearch(searchQuery ?? "");

  if (mode === "employees") {
    const desiredOrder = ["PS", "FM", "OP", "PL", "WD", "LAB", "APP"];
    const bucketMap = new Map<string, Employee[]>();

    for (const key of desiredOrder) bucketMap.set(key, []);
    bucketMap.set("OTHER", []);

    for (const emp of employeesAvailable ?? []) {
      if (!employeeMatches(emp, q)) continue;
      const key = getRoleBucketKey(
        (emp as any).role ?? (emp as any).designation,
      );
      const bucket = bucketMap.get(key) ?? bucketMap.get("OTHER")!;
      bucket.push(emp);
    }

    return [...desiredOrder, "OTHER"]
      .map((key) => {
        const items = bucketMap.get(key) ?? [];
        return {
          title: getRoleLabel(key),
          rows: items.map((emp) =>
            formatEmployeeAvailableLabel(emp, employeeAssignedProjectsById),
          ),
        };
      })
      .filter((section) => section.rows.length > 0);
  }

  if (mode === "materialInventory") {
    const itemsBySection = new Map<string, MaterialItem[]>();
    for (const item of materialItems ?? []) {
      if (
        q &&
        !`${item.name} ${item.unit ?? ""} ${item.notes ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }
      if (!itemsBySection.has(item.section_id)) {
        itemsBySection.set(item.section_id, []);
      }
      itemsBySection.get(item.section_id)!.push(item);
    }

    return (materialSections ?? [])
      .filter((section) => section.section_type === "material")
      .map((section) => ({
        title: section.name,
        rows: [...(itemsBySection.get(section.id) ?? [])]
          .sort((a, b) => natCollator.compare(a.name, b.name))
          .map((item) =>
            [
              item.name,
              item.unit,
              `Count: ${Number(item.quantity_on_hand ?? 0)}`,
            ]
              .map((part) => String(part ?? "").trim())
              .filter(Boolean)
              .join(" - "),
          ),
      }))
      .filter((section) => section.rows.length > 0);
  }

  const groups =
    inventoryGroups?.map((group) => ({
      ...group,
      category: String(group.category ?? "Other").trim() || "Other",
      items: group.items.filter((it) => equipmentMatches(it, q)),
    })) ??
    [
      {
        category: "Inventory",
        items: (employeesAvailable ?? []).filter((it) => equipmentMatches(it, q)),
      },
    ];

  return groups
    .filter((group) => group.items.length > 0)
    .map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) =>
        natCollator.compare(getEquipmentSortKey(a), getEquipmentSortKey(b)),
      ),
    }))
    .sort((a, b) => natCollator.compare(a.category, b.category))
    .map((group) => ({
      title: group.category,
      rows: group.items.map((it) =>
        formatEquipmentAvailableLabel(it, equipmentAssignedProjectsById),
      ),
    }));
}

export function printAvailableColumn(args: PrintableAvailableColumnArgs) {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const title =
    args.title ??
    (args.mode === "employees"
      ? "Employees"
      : args.mode === "inventory"
        ? "Equipment Inventory"
        : "Material Inventory");
  const sections = buildPrintableAvailableSections(args);
  const totalRows = sections.reduce((sum, section) => sum + section.rows.length, 0);
  const generatedAt = new Date().toLocaleString();

  const sectionHtml =
    sections.length > 0
      ? sections
          .map(
            (section) => `
              <section>
                <h2>${escapeHtml(section.title)} <span>${section.rows.length}</span></h2>
                <ol>
                  ${section.rows.map((row) => `<li>${escapeHtml(row)}</li>`).join("")}
                </ol>
              </section>
            `,
          )
          .join("")
      : `<p class="empty">No entries to print.</p>`;

  const printHtml = `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            color: #111827;
            font-family: Arial, sans-serif;
            margin: 24px;
          }
          header {
            border-bottom: 2px solid #111827;
            margin-bottom: 18px;
            padding-bottom: 10px;
          }
          h1 {
            font-size: 22px;
            margin: 0 0 6px;
          }
          .meta {
            color: #475569;
            font-size: 12px;
          }
          section {
            break-inside: avoid;
            margin: 0 0 18px;
          }
          h2 {
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            font-size: 14px;
            margin: 0 0 8px;
            padding: 7px 9px;
          }
          h2 span {
            color: #64748b;
            font-size: 12px;
            font-weight: 400;
          }
          ol {
            margin: 0;
            padding-left: 24px;
          }
          li {
            border-bottom: 1px solid #e5e7eb;
            font-size: 12px;
            line-height: 1.35;
            padding: 5px 0;
          }
          .empty {
            color: #64748b;
            font-size: 13px;
          }
          @page { margin: 0.5in; }
        </style>
      </head>
      <body>
        <header>
          <h1>${escapeHtml(title)}</h1>
          <div class="meta">${totalRows} entries &bull; Generated ${escapeHtml(generatedAt)}</div>
        </header>
        ${sectionHtml}
      </body>
    </html>`;

  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.setAttribute("aria-hidden", "true");
  document.body.appendChild(frame);

  const frameWindow = frame.contentWindow;
  const frameDoc = frame.contentDocument ?? frameWindow?.document;
  if (!frameWindow || !frameDoc) {
    frame.remove();
    return;
  }

  frameDoc.open();
  frameDoc.write(printHtml);
  frameDoc.close();

  const cleanup = () => {
    window.setTimeout(() => frame.remove(), 500);
  };
  frameWindow.onafterprint = cleanup;

  frameWindow.focus();
  window.setTimeout(() => {
    frameWindow.print();
    window.setTimeout(cleanup, 30000);
  }, 100);
}

export function AvailableColumn({
  mode,
  title,
  searchQuery,
  selectedId,
  onSelectItem,
  employeesAvailable,
  employeeSections,
  employeeAssignedProjectsById,
  equipmentAssignedProjectsById,
  inventoryGroups,
  materialSections,
  materialItems,
  onSetMode,
  onAddSection,
  onEditSection,
  onDeleteSection,
  onAddEmployee,
  onAddEquipment,
  onAddMaterial,
  onMaterialQuantityChange,
  onMaterialEdit,
  onManageSection,
  onManageMaterial,
  onEmployeeDblClick,
  onEquipmentDblClick,
}: AvailableColumnProps) {
  const q = useMemo(() => normalizeSearch(searchQuery ?? ""), [searchQuery]);

  const roleGroups = useMemo<RoleGroup[]>(() => {
    if (mode !== "employees") return [];

    const desiredOrder = ["PS", "FM", "OP", "PL", "WD", "LAB", "APP"];
    const bucketMap = new Map<string, Employee[]>();
    const customSections = (employeeSections ?? []).filter(
      (section) => section.section_type === "employees",
    );

    for (const key of desiredOrder) bucketMap.set(key, []);
    for (const section of customSections) bucketMap.set(section.name, []);
    bucketMap.set("OTHER", []);

    for (const emp of employeesAvailable) {
      if (!employeeMatches(emp, q)) continue;
      const rawSectionName = getEmployeeSectionName(emp);
      const knownKey = getRoleBucketKey(rawSectionName);
      const customMatch = customSections.find(
        (section) =>
          normalizeSectionName(section.name) ===
          normalizeSectionName(rawSectionName),
      );
      const key = customMatch?.name ?? knownKey;
      const bucket = bucketMap.get(key) ?? bucketMap.get("OTHER")!;
      bucket.push(emp);
    }

    const result: RoleGroup[] = [];

    for (const key of desiredOrder) {
      const items = bucketMap.get(key) ?? [];
      if (items.length) result.push({ key, label: getRoleLabel(key), items });
    }

    for (const section of customSections) {
      const items = bucketMap.get(section.name) ?? [];
      result.push({ key: section.name, label: section.name, items });
    }

    const others = bucketMap.get("OTHER") ?? [];
    if (others.length) {
      result.push({
        key: "OTHER",
        label: getRoleLabel("OTHER"),
        items: others,
      });
    }

    return result;
  }, [mode, employeesAvailable, employeeSections, q]);

  const sortedInventoryGroups = useMemo<InventoryGroup[] | undefined>(() => {
    if (mode !== "inventory") return undefined;
    if (!inventoryGroups) return inventoryGroups;

    return inventoryGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((it) => equipmentMatches(it, q)),
      }))
      .filter((g) => !q || g.items.length > 0)
      .map((group) => ({
        ...group,
        category: String(group.category ?? "Other").trim() || "Other",
        items: [...group.items].sort((a, b) =>
          natCollator.compare(getEquipmentSortKey(a), getEquipmentSortKey(b)),
        ),
      }))
      .sort((a, b) => natCollator.compare(a.category, b.category));
  }, [mode, inventoryGroups, q]);

  const materialGroups = useMemo(() => {
    if (mode !== "materialInventory") return [];
    const sections = (materialSections ?? []).filter(
      (section) => section.section_type === "material",
    );
    const bySection = new Map<string, MaterialItem[]>();
    for (const section of sections) bySection.set(section.id, []);
    for (const item of materialItems ?? []) {
      if (q && !`${item.name} ${item.unit ?? ""} ${item.notes ?? ""}`.toLowerCase().includes(q)) {
        continue;
      }
      if (!bySection.has(item.section_id)) bySection.set(item.section_id, []);
      bySection.get(item.section_id)!.push(item);
    }
    return sections.map((section) => ({
      section,
      items: [...(bySection.get(section.id) ?? [])].sort((a, b) =>
        natCollator.compare(a.name, b.name),
      ),
    }));
  }, [mode, materialSections, materialItems, q]);

  const itemsForDnd = useMemo(() => {
    if (mode === "inventory" && sortedInventoryGroups?.length) {
      return sortedInventoryGroups.flatMap((g) => g.items);
    }
    if (mode === "employees" && roleGroups.length) {
      return roleGroups.flatMap((g) => g.items);
    }

    if (mode === "employees") {
      return (employeesAvailable ?? []).filter((e) => employeeMatches(e, q));
    }

    if (mode === "inventory") {
      return (employeesAvailable ?? []).filter((e) => equipmentMatches(e, q));
    }

    return [];
  }, [mode, sortedInventoryGroups, roleGroups, employeesAvailable, q]);

  const indexById = useMemo(() => {
    const m: Record<string, number> = {};
    if (mode === "employees") {
      itemsForDnd.forEach((it: any, i) => {
        const id = String(it?.id ?? "").trim();
        if (id) m[id] = i;
      });
    } else {
      itemsForDnd.forEach((it: any, i) => {
        const id = getEquipmentId(it);
        if (id) m[id] = i;
      });
    }
    return m;
  }, [itemsForDnd, mode]);

  return (
    <section className="flex h-full flex-col rounded-xl bg-white shadow-sm">
      <div className="flex flex-col gap-2 border-b px-3 py-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-semibold">{title}</span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAddSection(mode)}
              className="inline-flex h-6 flex-shrink-0 items-center justify-center rounded-full border border-slate-300 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              title="Add section"
            >
              + Section
            </button>

            <button
              type="button"
              onClick={() =>
                printAvailableColumn({
                  mode,
                  title,
                  searchQuery,
                  employeesAvailable,
                  employeeAssignedProjectsById,
                  equipmentAssignedProjectsById,
                inventoryGroups,
                materialSections,
                materialItems,
              })
              }
              className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100"
              title={`Print ${
                mode === "employees"
                  ? "employees"
                  : mode === "inventory"
                    ? "equipment inventory"
                    : "material inventory"
              }`}
              aria-label={`Print ${
                mode === "employees"
                  ? "employees"
                  : mode === "inventory"
                    ? "equipment inventory"
                    : "material inventory"
              }`}
            >
              <PrintIcon />
            </button>

            {mode !== "materialInventory" && (
              <button
                type="button"
                onClick={() => {
                  if (mode === "employees") onAddEmployee({});
                  else onAddEquipment({});
                }}
                className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                title={mode === "employees" ? "Add employee" : "Add equipment"}
              >
                +
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center">
          <div className="grid w-full grid-cols-3 rounded-full bg-slate-100 p-0.5 text-[10px]">
            <button
              type="button"
              className={
                "rounded-full px-1 py-1 leading-tight " +
                (mode === "employees"
                  ? "bg-white shadow-sm font-semibold text-slate-800"
                  : "text-slate-500 hover:text-slate-700")
              }
              onClick={() => {
                if (mode !== "employees") onSetMode("employees");
              }}
            >
              Employees
            </button>
            <button
              type="button"
              className={
                "rounded-full px-1 py-1 leading-tight " +
                (mode === "inventory"
                  ? "bg-white shadow-sm font-semibold text-slate-800"
                  : "text-slate-500 hover:text-slate-700")
              }
              onClick={() => {
                if (mode !== "inventory") onSetMode("inventory");
              }}
            >
              Equipment Inventory
            </button>
            <button
              type="button"
              className={
                "rounded-full px-1 py-1 leading-tight " +
                (mode === "materialInventory"
                  ? "bg-white shadow-sm font-semibold text-slate-800"
                  : "text-slate-500 hover:text-slate-700")
              }
              onClick={() => {
                if (mode !== "materialInventory") {
                  onSetMode("materialInventory");
                }
              }}
            >
              Material Inventory
            </button>
          </div>
        </div>
      </div>

      <Droppable droppableId="unassigned">
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="flex-1 overflow-y-auto px-2 py-2 text-xs"
          >
            {q && itemsForDnd.length === 0 && (
              <div className="p-2 text-[11px] text-slate-500">
                No matches in Available list.
              </div>
            )}

            {mode === "inventory" &&
              sortedInventoryGroups?.map((group) => (
                <div
                  key={group.category}
                  className="mb-3 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <div
                    className="flex items-center justify-between border-b bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600"
                    onDoubleClick={() =>
                      onManageSection("inventory", {
                        id: group.categoryId ?? null,
                        name: group.category,
                        itemCount: group.items.length,
                      })
                    }
                    title="Double-click to edit or delete section"
                  >
                    <span>
                      {group.category}{" "}
                      <span className="ml-1 text-[10px] text-slate-400">
                        {group.items.length}
                      </span>
                    </span>

                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 text-[11px] font-semibold hover:bg-white"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddEquipment({ categoryName: group.category })
                      }}
                      title="Add equipment in this category"
                    >
                      +
                    </button>
                  </div>

                  <div className="px-2 py-1">
                    {group.items.map((it) => {
                      const eid = getEquipmentId(it);
                      const label = formatEquipmentAvailableLabel(
                        it,
                        equipmentAssignedProjectsById,
                      );
                      const idx = eid ? (indexById[eid] ?? 0) : 0;
                      const isSelected = !!q && selectedId === eid;

                      return (
                        <Draggable
                          draggableId={`emp:${eid}`}
                          index={idx}
                          key={`emp:${eid}`}
                          isDragDisabled={!eid}
                        >
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className={
                                "mb-1 cursor-grab active:cursor-grabbing select-none rounded border px-2 py-0.5 text-[11px] leading-tight " +
                                (isSelected
                                  ? "border-blue-400 bg-blue-50"
                                  : "border-slate-200 bg-white hover:bg-slate-50")
                              }
                              onClick={() => onSelectItem?.(eid)}
                              onDoubleClick={() => onEquipmentDblClick?.(it)}
                              title={label}
                            >
                              <span className="truncate block">{label}</span>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                  </div>
                </div>
              ))}

            {mode === "materialInventory" &&
              materialGroups.map((group) => (
                <div
                  key={group.section.id}
                  className="mb-3 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <div
                    className="flex items-center justify-between border-b bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600"
                    onDoubleClick={() =>
                      onManageSection("materialInventory", {
                        id: group.section.id,
                        name: group.section.name,
                        itemCount: group.items.length,
                      })
                    }
                    title="Double-click to edit or delete section"
                  >
                    <span>
                      {group.section.name}{" "}
                      <span className="ml-1 text-[10px] text-slate-400">
                        {group.items.length}
                      </span>
                    </span>

                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 text-[11px] font-semibold hover:bg-white"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddMaterial({ sectionId: group.section.id })
                      }}
                      title="Add material in this section"
                    >
                      +
                    </button>
                  </div>

                  <div className="px-2 py-1">
                    {group.items.map((item) => {
                      const label = [item.name, item.unit]
                        .map((part) => String(part ?? "").trim())
                        .filter(Boolean)
                        .join(" - ");
                      return (
                        <Draggable
                          key={`mat:${item.id}`}
                          draggableId={`mat:${item.id}`}
                          index={Math.max(
                            0,
                            (materialItems ?? []).findIndex(
                              (x) => x.id === item.id,
                            ),
                          )}
                          isDragDisabled={Number(item.quantity_on_hand ?? 0) <= 0}
                        >
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className="mb-1 flex cursor-grab select-none items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] leading-tight active:cursor-grabbing"
                              title={item.notes ?? label}
                              onDoubleClick={() => onManageMaterial(item)}
                            >
                              <span className="block min-w-0 flex-1 truncate">
                                {label}
                              </span>
                              <button
                                type="button"
                                className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-semibold hover:bg-slate-100"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onMaterialQuantityChange(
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
                                className="h-5 w-12 rounded border border-slate-300 px-1 text-center text-[11px]"
                                value={Number(item.quantity_on_hand ?? 0)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onMaterialQuantityChange(
                                    item.id,
                                    Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                  )
                                }
                              />
                              <button
                                type="button"
                                className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-semibold hover:bg-slate-100"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onMaterialQuantityChange(
                                    item.id,
                                    Number(item.quantity_on_hand ?? 0) + 1,
                                  );
                                }}
                              >
                                +
                              </button>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                  </div>
                </div>
              ))}

            {mode === "employees" &&
              roleGroups.map((group) => (
                <div
                  key={group.key}
                  className="mb-3 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <div
                    className="flex items-center justify-between border-b bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600"
                    onDoubleClick={() => {
                      const section = employeeSections?.find(
                        (s) => s.name === group.label,
                      );
                      onManageSection("employees", {
                        id: section?.id ?? null,
                        name: group.label,
                        itemCount: group.items.length,
                      });
                    }}
                    title="Double-click to edit or delete section"
                  >
                    <span>
                      {group.label}{" "}
                      <span className="ml-1 text-[10px] text-slate-400">
                        {group.items.length}
                      </span>
                    </span>

                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 text-[11px] font-semibold hover:bg-white"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddEmployee({ role: group.key });
                      }}
                      title={`Add ${group.label}`}
                    >
                      +
                    </button>
                  </div>

                  <div className="px-2 py-1.5">
                    {group.items.map((emp) => {
                      const idx = indexById[emp.id] ?? 0;
                      const label = formatEmployeeAvailableLabel(
                        emp,
                        employeeAssignedProjectsById,
                      );
                      const isSelected = !!q && selectedId === emp.id;

                      return (
                        <Draggable
                          key={`emp:${emp.id}`}
                          draggableId={`emp:${emp.id}`}
                          index={idx}
                        >
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className={
                                "mb-1 cursor-grab active:cursor-grabbing select-none rounded border px-2 py-1 " +
                                (isSelected
                                  ? "border-blue-400 bg-blue-50"
                                  : "border-slate-200 bg-white hover:bg-slate-50")
                              }
                              onClick={() => onSelectItem?.(emp.id)}
                              onDoubleClick={() => onEmployeeDblClick?.(emp)}
                              title={label}
                            >
                              {label}
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                  </div>
                </div>
              ))}

            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
}
