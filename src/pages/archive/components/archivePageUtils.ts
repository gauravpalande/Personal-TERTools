type AssignmentLogTargetType = "EMPLOYEE" | "EQUIPMENT";

export type ArchivedProjectHistoryLogRow = {
  target_id: string | null;
  target_name: string | null;
  target_type: string | null;
  from_project_id: string | null;
  to_project_id: string | null;
};

export type ArchivedProjectHistoryItem = {
  id: string;
  name: string;
};

export type ArchivedProjectHistory = {
  employees: ArchivedProjectHistoryItem[];
  equipment: ArchivedProjectHistoryItem[];
};

export type ArchivedProjectHistoryMap = Record<string, ArchivedProjectHistory>;

function emptyHistory(): ArchivedProjectHistory {
  return {
    employees: [],
    equipment: [],
  };
}

function normalizeTargetType(raw: string | null): AssignmentLogTargetType | null {
  const value = String(raw ?? "")
    .trim()
    .toUpperCase();

  if (value === "EMPLOYEE" || value === "EQUIPMENT") {
    return value;
  }

  return null;
}

function normalizeName(rawName: string | null, fallbackId: string): string {
  const trimmed = String(rawName ?? "").trim();
  return trimmed || fallbackId;
}

function ensureProjectHistory(
  map: ArchivedProjectHistoryMap,
  projectId: string,
): ArchivedProjectHistory {
  map[projectId] ??= emptyHistory();
  return map[projectId];
}

function pushUniqueItem(
  items: ArchivedProjectHistoryItem[],
  seenIds: Set<string>,
  id: string,
  name: string,
) {
  if (seenIds.has(id)) return;
  seenIds.add(id);
  items.push({ id, name });
}

export function buildArchivedProjectHistoryMap(
  projectIds: string[],
  rows: ArchivedProjectHistoryLogRow[],
): ArchivedProjectHistoryMap {
  const historyMap: ArchivedProjectHistoryMap = {};
  const allowedProjectIds = new Set(projectIds.map((projectId) => String(projectId)));
  const seenByProject = new Map<
    string,
    { employees: Set<string>; equipment: Set<string> }
  >();

  for (const projectId of allowedProjectIds) {
    historyMap[projectId] = emptyHistory();
    seenByProject.set(projectId, {
      employees: new Set<string>(),
      equipment: new Set<string>(),
    });
  }

  for (const row of rows) {
    const targetType = normalizeTargetType(row.target_type);
    const targetId = String(row.target_id ?? "").trim();
    if (!targetType || !targetId) continue;

    const touchedProjectIds = [row.from_project_id, row.to_project_id]
      .map((projectId) => String(projectId ?? "").trim())
      .filter((projectId) => projectId.length > 0 && allowedProjectIds.has(projectId));

    if (touchedProjectIds.length === 0) continue;

    const targetName = normalizeName(row.target_name, targetId);

    for (const projectId of touchedProjectIds) {
      const projectHistory = ensureProjectHistory(historyMap, projectId);
      const seen = seenByProject.get(projectId);
      if (!seen) continue;

      if (targetType === "EMPLOYEE") {
        pushUniqueItem(projectHistory.employees, seen.employees, targetId, targetName);
      } else {
        pushUniqueItem(projectHistory.equipment, seen.equipment, targetId, targetName);
      }
    }
  }

  for (const projectId of Object.keys(historyMap)) {
    historyMap[projectId].employees.sort((left, right) =>
      left.name.localeCompare(right.name),
    );
    historyMap[projectId].equipment.sort((left, right) =>
      left.name.localeCompare(right.name),
    );
  }

  return historyMap;
}

export function filterArchivedProjectHistoryToEmployeeIds(
  historyMap: ArchivedProjectHistoryMap,
  allowedEmployeeIds: Set<string>,
): ArchivedProjectHistoryMap {
  const next: ArchivedProjectHistoryMap = {};

  for (const [projectId, history] of Object.entries(historyMap)) {
    next[projectId] = {
      employees: history.employees.filter((employee) =>
        allowedEmployeeIds.has(employee.id),
      ),
      equipment: [...history.equipment],
    };
  }

  return next;
}
