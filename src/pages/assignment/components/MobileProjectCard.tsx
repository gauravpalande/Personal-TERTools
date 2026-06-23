import React, { useMemo, useState } from "react";
import type { Project } from "../../assignment/types";
import type { Employee as ColumnEmployee } from "./Column";
import { ProjectActionsMenu } from "../../shared/components/ProjectActionsMenu";
import { buildEquipmentLabel } from "../utils/assignmentHelpers";

type MobileProjectCardProps = {
  project: Project;
  employeeCount: number;
  equipmentCount: number;
  materialCount: number;
  assignedEmployees: ColumnEmployee[];
  assignedEquipment: any[];
  assignedMaterials: any[];
  onOpenProject: () => void;
  onArchiveProject: () => void;
  onDeleteProject: () => void;
  canDeleteProject?: boolean;
  archivingProject?: boolean;
  onEmployeeTap: (emp: ColumnEmployee) => void;
  onEquipmentTap: (eq: any) => void;
};

type ExpandedSection = "employees" | "equipment" | "materials" | null;

function getHour24FromTimeString(time?: string | null): number | null {
  if (!time) return null;
  const trimmed = time.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  let isPm = false;

  if (upper.endsWith("AM") || upper.endsWith("PM")) {
    isPm = upper.endsWith("PM");
    const withoutSuffix = trimmed.replace(/am/i, "").replace(/pm/i, "").trim();
    const [h] = withoutSuffix.split(":");
    const hour12 = Number(h);
    if (Number.isNaN(hour12)) return null;
    if (isPm) return hour12 === 12 ? 12 : hour12 + 12;
    return hour12 === 12 ? 0 : hour12;
  }

  const [h] = trimmed.split(":");
  const hour24 = Number(h);
  if (Number.isNaN(hour24)) return null;
  return hour24;
}

function getNavyBgClass(startTime?: string | null) {
  const hour = getHour24FromTimeString(startTime);
  if (hour === null) return "bg-[#0a2a5e]";
  if (hour >= 5 && hour < 18) return "bg-[#1e3a8a]";
  return "bg-[#0a1a33]";
}

function getEmployeeLabel(emp: ColumnEmployee): string {
  return String(emp?.full_name ?? "").trim() || "Employee";
}

function getEquipmentLabel(eq: any): string {
  return buildEquipmentLabel({
    eqpt_no: eq?.eqpt_no ?? null,
    make: eq?.make ?? null,
    model: eq?.model ?? null,
    category_name: eq?.category_name ?? eq?.designation ?? null,
  });
}

export default function MobileProjectCard({
  project,
  employeeCount,
  equipmentCount,
  materialCount,
  assignedEmployees,
  assignedEquipment,
  assignedMaterials,
  onOpenProject,
  onArchiveProject,
  onDeleteProject,
  canDeleteProject = true,
  archivingProject = false,
  onEmployeeTap,
  onEquipmentTap,
}: MobileProjectCardProps) {
  const [expandedSection, setExpandedSection] = useState<ExpandedSection>(null);

  const navyBgClass = getNavyBgClass(project.start_time ?? null);

  const encodedAddr = project.location_address
    ? encodeURIComponent(project.location_address)
    : null;

  const mapEmbedSrc = encodedAddr
    ? `https://www.google.com/maps?q=${encodedAddr}&output=embed`
    : null;

  const mapLink = encodedAddr
    ? `https://www.google.com/maps/search/?api=1&query=${encodedAddr}`
    : null;

  const employeesSorted = useMemo(() => {
    return [...(assignedEmployees ?? [])].sort((a, b) =>
      String(a?.full_name ?? "").localeCompare(String(b?.full_name ?? "")),
    );
  }, [assignedEmployees]);

  const equipmentSorted = useMemo(() => {
    return [...(assignedEquipment ?? [])].sort((a, b) =>
      getEquipmentLabel(a).localeCompare(getEquipmentLabel(b)),
    );
  }, [assignedEquipment]);

  const materialsSorted = useMemo(() => {
    return [...(assignedMaterials ?? [])].sort((a, b) =>
      String(a?.full_name ?? a?.name ?? "").localeCompare(
        String(b?.full_name ?? b?.name ?? ""),
      ),
    );
  }, [assignedMaterials]);

  const toggleSection = (section: ExpandedSection) => {
    setExpandedSection((prev) => (prev === section ? null : section));
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className={`${navyBgClass} px-4 py-3 text-white`}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 cursor-pointer" onClick={onOpenProject}>
            <h3 className="truncate text-sm font-semibold">{project.name}</h3>
            {project.description && (
              <p className="mt-1 line-clamp-2 text-xs text-white/80">
                {project.description}
              </p>
            )}
          </div>

          <ProjectActionsMenu
            onArchiveProject={onArchiveProject}
            onDeleteProject={onDeleteProject}
            disabled={archivingProject}
            canDeleteProject={canDeleteProject}
          />
        </div>
      </div>

      <div className="space-y-3 px-4 py-3 text-sm text-slate-700">
        {(project.start_date || project.start_time) && (
          <div className="flex flex-wrap gap-2">
            {project.start_date && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium">
                Start Date: {project.start_date}
              </span>
            )}
            {project.start_time && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium">
                Start Time: {project.start_time}
              </span>
            )}
          </div>
        )}

        {project.location_address && (
          <div className="space-y-2">
            <div className="text-xs">
              <span className="font-semibold">Location: </span>
              <span className="whitespace-pre-line">
                {project.location_address}
              </span>
            </div>

            {mapEmbedSrc && mapLink && (
              <div className="relative overflow-hidden rounded-md border border-slate-200">
                <iframe
                  title={`${project.name} location map`}
                  src={mapEmbedSrc}
                  className="h-28 w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${project.name} in Google Maps`}
                  className="absolute inset-0"
                />
              </div>
            )}
          </div>
        )}

        <div className="border-t pt-2">
          <div className="flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              className="text-left text-slate-600"
              onClick={() => toggleSection("employees")}
            >
              Employees:{" "}
              <span className="font-semibold text-slate-900">
                {employeeCount}
              </span>
            </button>

            <button
              type="button"
              className="text-left text-slate-600"
              onClick={() => toggleSection("equipment")}
            >
              Equipment:{" "}
              <span className="font-semibold text-slate-900">
                {equipmentCount}
              </span>
            </button>

            <button
              type="button"
              className="text-left text-slate-600"
              onClick={() => toggleSection("materials")}
            >
              Material:{" "}
              <span className="font-semibold text-slate-900">
                {materialCount}
              </span>
            </button>
          </div>

          {expandedSection === "employees" && (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Assigned Employees
              </div>

              {employeesSorted.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No employees assigned.
                </div>
              ) : (
                <div className="space-y-2">
                  {employeesSorted.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
                      onClick={() => onEmployeeTap(emp)}
                    >
                      {getEmployeeLabel(emp)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {expandedSection === "equipment" && (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Assigned Equipment
              </div>

              {equipmentSorted.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No equipment assigned.
                </div>
              ) : (
                <div className="space-y-2">
                  {equipmentSorted.map((eq, idx) => {
                    const key = String(
                      eq?.id ?? eq?.equipment_id ?? eq?.inventory_id ?? idx,
                    );

                    return (
                      <button
                        key={key}
                        type="button"
                        className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
                        onClick={() => onEquipmentTap(eq)}
                      >
                        {getEquipmentLabel(eq)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {expandedSection === "materials" && (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Assigned Material
              </div>

              {materialsSorted.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No material assigned.
                </div>
              ) : (
                <div className="space-y-2">
                  {materialsSorted.map((material) => (
                    <div
                      key={material.id}
                      className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-800"
                    >
                      {material.full_name ?? material.name}{" "}
                      <span className="font-semibold">
                        ({Number(material.quantity ?? 0)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
