// pages/assignment/utils.ts
export function noteKey(projectId: string, employeeId: string) {
  return `${projectId}::${employeeId}`;
}

export function parseDraggable(draggableId: string): {
  kind: "emp" | "asgn";
  employeeId: string;
  fromProjectId?: string;
} | null {
  const s = String(draggableId ?? "").trim();
  if (!s) return null;

  // available list: emp:<id>
  if (s.startsWith("emp:")) {
    const id = s.slice("emp:".length).trim();

    // guard against empty ids like "emp:"
    if (!id) return null;

    // optional hardening: handle accidental "emp:emp:<id>"
    if (id.startsWith("emp:")) {
      const inner = id.slice("emp:".length).trim();
      if (!inner) return null;
      return { kind: "emp", employeeId: inner };
    }

    return { kind: "emp", employeeId: id };
  }

  if (s.startsWith("mat:")) {
    const id = s.slice("mat:".length).trim();
    if (!id) return null;
    return { kind: "emp", employeeId: id };
  }

  // project cards: asgn:<projectId>:<id>
  if (s.startsWith("asgn:")) {
    const rest = s.slice("asgn:".length);
    const parts = rest.split(":");

    if (parts.length < 2) return null;

    const projectId = (parts[0] ?? "").trim();
    const employeeId = parts.slice(1).join(":").trim();

    // guard against malformed values like "asgn::<id>" or "asgn:proj:"
    if (!projectId || !employeeId) return null;

    return { kind: "asgn", employeeId, fromProjectId: projectId };
  }

  return null;
}


export function isDuplicatePkError(message: string) {
  return (
    message.includes("duplicate key value violates unique constraint") &&
    message.includes("project_assignments_pkey")
  );
}
