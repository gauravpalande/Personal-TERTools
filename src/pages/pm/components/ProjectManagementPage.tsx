import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../../supabaseClient";
import {
  clearCachedResource,
  getCachedResource,
} from "../../shared/utils/resourceCache";
import { ConfirmDialog } from "../../shared/components/AppShellPrimitives";
import { ProjectManagementEmployeesSection } from "./ProjectManagementEmployeesSection";
import { ProjectManagementHeader } from "./ProjectManagementHeader";
import { ProjectManagementLogsDrawer } from "./ProjectManagementLogsDrawer";
import {
  PM_ADMIN_EMAILS,
  PM_ALLOWED_EMAILS,
  PM_PATH,
  PNL_RETURN_TO_KEY,
  STARTER_EMPLOYEES,
  calcJobCost,
  calcMarginPct,
  normalizeEmail,
  normalizeName,
  toInt,
  toNumber,
  type DbPnlRow,
  type EmployeeSection,
  type PnlChangeLogRow,
  type PnlSummary,
  type ProjectManagementPageProps,
} from "./projectManagementPageUtils";

const NAVY = "#0a2a5e";
const ORANGE = "#ff5a00";
const ALL_EMPLOYEES_FILTER = "__all__";
const PM_EMPLOYEES_CACHE_KEY = "pm:employees";
const PM_EMPLOYEES_CACHE_TTL_MS = 60 * 1000;

export default function ProjectManagementPage({
  actorEmail,
  actorId,
}: ProjectManagementPageProps) {
  const navigate = useNavigate();

  const actorEmailNorm = useMemo(
    () => normalizeEmail(actorEmail),
    [actorEmail],
  );
  const isAdmin = useMemo(
    () => PM_ADMIN_EMAILS.has(actorEmailNorm),
    [actorEmailNorm],
  );
  const isAllowed = useMemo(
    () => PM_ALLOWED_EMAILS.has(actorEmailNorm),
    [actorEmailNorm],
  );
  const canAccess = isAdmin || isAllowed;

  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string>("");
  const [showCreate, setShowCreate] = useState(false);
  const [newEmployeeName, setNewEmployeeName] = useState("");
  const [newEmployeeEmail, setNewEmployeeEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingCreate, setSavingCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<EmployeeSection[]>([]);
  const [summaryByEmpId, setSummaryByEmpId] = useState<
    Record<string, PnlSummary | null>
  >({});
  const [summaryLoadingByEmpId, setSummaryLoadingByEmpId] = useState<
    Record<string, boolean>
  >({});
  const [showLogs, setShowLogs] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logs, setLogs] = useState<PnlChangeLogRow[]>([]);
  const [logsEmployeeFilter, setLogsEmployeeFilter] =
    useState<string>(ALL_EMPLOYEES_FILTER);
  const [expandedLogIds, setExpandedLogIds] = useState<Set<string>>(new Set());
  const [pendingDeleteEmployee, setPendingDeleteEmployee] =
    useState<EmployeeSection | null>(null);

  useEffect(() => {
    if (!canAccess) {
      navigate("/home", { replace: true });
    }
  }, [canAccess, navigate]);

  useEffect(() => {
    try {
      sessionStorage.setItem(PNL_RETURN_TO_KEY, PM_PATH);
    } catch {
      // ignore
    }
  }, []);

  function canViewEmployee(emp: EmployeeSection) {
    if (!emp.isActive) return false;
    if (isAdmin) return true;

    const empEmail = normalizeEmail(emp.email);
    if (!empEmail) return false;
    return actorEmailNorm === empEmail;
  }

  function openPnl(empId: string) {
    const returnTo = PM_PATH;
    try {
      sessionStorage.setItem(PNL_RETURN_TO_KEY, returnTo);
    } catch {
      // ignore
    }
    const qs = `?returnTo=${encodeURIComponent(returnTo)}`;
    navigate(`/pnl/${empId}${qs}`, { state: { returnTo } });
  }

  async function handleLogout() {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    } finally {
      navigate("/login", { replace: true });
    }
  }

  async function loadEmployees() {
    if (!canAccess) return;

    try {
      setLoading(true);
      setErrorMsg(null);

      const rows = await getCachedResource(
        PM_EMPLOYEES_CACHE_KEY,
        PM_EMPLOYEES_CACHE_TTL_MS,
        async () => {
          const { data, error } = await supabase
            .from("pm_employees")
            .select("id, full_name, email, is_active")
            .order("full_name", { ascending: true });

          if (error) throw error;
          return (data ?? []) as any[];
        },
      );

      if (rows.length === 0 && isAdmin) {
        const payload = STARTER_EMPLOYEES.map((employee) => ({
          full_name: employee.full_name,
          email: employee.email,
          is_active: true,
        }));

        const { data: seeded, error: seedError } = await supabase
          .from("pm_employees")
          .insert(payload)
          .select("id, full_name, email, is_active");

        if (seedError) throw seedError;
        clearCachedResource(PM_EMPLOYEES_CACHE_KEY);

        const mappedSeeded: EmployeeSection[] = (seeded ?? []).map((row: any) => ({
          id: row.id,
          name: row.full_name,
          email: row.email ?? null,
          isActive: row.is_active ?? true,
        }));

        setEmployees(mappedSeeded);
        const firstVisible = mappedSeeded.find((employee) => canViewEmployee(employee));
        setOpenId(firstVisible?.id ?? "");
        return;
      }

      const mapped: EmployeeSection[] = rows.map((row) => ({
        id: row.id,
        name: row.full_name,
        email: row.email ?? null,
        isActive: row.is_active ?? true,
      }));

      setEmployees(mapped);
      if (!mapped.some((employee) => employee.id === openId)) {
        const firstVisible = mapped.find((employee) => canViewEmployee(employee));
        setOpenId(firstVisible?.id ?? "");
      }
    } catch (e: any) {
      console.error("[pm] loadEmployees error", e);
      setErrorMsg(e?.message ?? "Failed to load Project Management employees.");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccess, isAdmin, actorEmailNorm]);

  const visibleEmployees = useMemo(() => {
    return employees.filter(canViewEmployee);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, actorEmailNorm, isAdmin]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return visibleEmployees;
    return visibleEmployees.filter(
      (employee) =>
        employee.name.toLowerCase().includes(normalizedQuery) ||
        normalizeEmail(employee.email).includes(normalizedQuery),
    );
  }, [visibleEmployees, query]);

  useEffect(() => {
    if (!openId) return;
    const stillVisible = filtered.some((employee) => employee.id === openId);
    if (!stillVisible) setOpenId(filtered[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered.length]);

  async function fetchSummary(empId: string) {
    if (!canAccess) return;
    if (summaryByEmpId[empId] !== undefined) return;
    if (summaryLoadingByEmpId[empId]) return;

    setSummaryLoadingByEmpId((prev) => ({ ...prev, [empId]: true }));

    try {
      const { data, error } = await supabase
        .from("pm_pnl_rows")
        .select(
          "contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
        )
        .eq("employee_id", empId);

      if (error) throw error;

      const rows: DbPnlRow[] = (data ?? []).map((row: any) => ({
        contract_amount: toNumber(row.contract_amount),
        materials: toNumber(row.materials),
        labor: toNumber(row.labor),
        equipment: toNumber(row.equipment),
        subcontract: toNumber(row.subcontract),
        other: toNumber(row.other),
        total_cors: toInt(row.total_cors),
        cors_amount: toNumber(row.cors_amount),
      }));

      if (rows.length === 0) {
        setSummaryByEmpId((prev) => ({ ...prev, [empId]: null }));
        return;
      }

      const contractTotal = rows.reduce(
        (sum, row) => sum + (row.contract_amount || 0),
        0,
      );
      const jobCostTotals = rows.reduce((sum, row) => sum + calcJobCost(row), 0);
      const totalCors = rows.reduce((sum, row) => sum + (row.total_cors || 0), 0);
      const corsAmount = rows.reduce(
        (sum, row) => sum + (row.cors_amount || 0),
        0,
      );
      const grossProfit = contractTotal - jobCostTotals;

      const margins = rows.map(calcMarginPct).filter((m) => Number.isFinite(m));
      const avgMargin = margins.length
        ? margins.reduce((sum, value) => sum + value, 0) / margins.length
        : 0;

      setSummaryByEmpId((prev) => ({
        ...prev,
        [empId]: {
          contractTotal,
          jobCostTotals,
          totalCors,
          corsAmount,
          grossProfit,
          avgMargin,
        },
      }));
    } catch (e) {
      console.error("[pm] fetchSummary error", e);
      setSummaryByEmpId((prev) => ({ ...prev, [empId]: null }));
    } finally {
      setSummaryLoadingByEmpId((prev) => ({ ...prev, [empId]: false }));
    }
  }

  function toggleOpen(id: string) {
    setOpenId((prev) => {
      const next = prev === id ? "" : id;
      if (next) void fetchSummary(next);
      return next;
    });
  }

  async function handleCreateEmployee() {
    if (!isAdmin) {
      alert("Only admins can add employees.");
      return;
    }

    const name = normalizeName(newEmployeeName);
    const email = normalizeEmail(newEmployeeEmail) || null;
    if (!name) return;

    const exists = employees.some(
      (employee) => employee.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (exists) {
      alert("An employee section with this name already exists.");
      return;
    }

    setSavingCreate(true);
    setErrorMsg(null);

    try {
      const payload: any = { full_name: name, email, is_active: true };

      const { data, error } = await supabase
        .from("pm_employees")
        .insert(payload)
        .select("id, full_name, email, is_active")
        .single();

      if (error) throw error;

      const created: EmployeeSection = {
        id: data.id,
        name: data.full_name,
        email: data.email ?? null,
        isActive: data.is_active ?? true,
      };
      clearCachedResource(PM_EMPLOYEES_CACHE_KEY);

      setEmployees((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
      );

      setNewEmployeeName("");
      setNewEmployeeEmail("");
      setShowCreate(false);

      if (canViewEmployee(created)) {
        setOpenId(created.id);
        void fetchSummary(created.id);
      } else {
        setOpenId("");
      }
    } catch (e: any) {
      console.error("[pm] create employee error", e);
      setErrorMsg(e?.message ?? "Failed to create employee section.");
      alert(e?.message ?? "Failed to create employee section.");
    } finally {
      setSavingCreate(false);
    }
  }

  async function handleDeleteEmployee(emp: EmployeeSection) {
    if (!isAdmin) {
      alert("Only admins can delete employee sections.");
      return;
    }

    const previousEmployees = employees;
    const previousOpenId = openId;

    try {
      setDeletingId(emp.id);
      setErrorMsg(null);

      setEmployees((prev) =>
        prev.map((employee) =>
          employee.id === emp.id ? { ...employee, isActive: false } : employee,
        ),
      );

      const { error } = await supabase
        .from("pm_employees")
        .update({ is_active: false })
        .eq("id", emp.id);
      if (error) throw error;
      clearCachedResource(PM_EMPLOYEES_CACHE_KEY);

      if (openId === emp.id) {
        const next = filtered.find((employee) => employee.id !== emp.id);
        setOpenId(next?.id ?? "");
      }
    } catch (e: any) {
      console.error("[pm] delete employee error", e);
      setEmployees(previousEmployees);
      setOpenId(previousOpenId);
      setErrorMsg(e?.message ?? "Failed to delete employee section.");
    } finally {
      setDeletingId(null);
      setPendingDeleteEmployee(null);
    }
  }

  function handleMessageEmployee(emp: EmployeeSection) {
    if (!emp.email) {
      alert("This employee section has no email set.");
      return;
    }

    const subject = encodeURIComponent("PNL Reports");
    const body = encodeURIComponent(
      `Hi ${emp.name},\n\nQuick note regarding the PNL Reports section.\n\nThanks,`,
    );
    window.location.href = `mailto:${emp.email}?subject=${subject}&body=${body}`;
  }

  async function loadPnlChangeLogs() {
    if (!canAccess) return;

    try {
      setLogsLoading(true);
      setLogsError(null);

      let queryBuilder = supabase
        .from("v_pm_pnl_change_logs")
        .select(
          "id, at, actor_email, actor_id, actor_display, employee_id, employee_name, pnl_row_id, action, changed_fields, before_values, after_values",
        )
        .order("at", { ascending: false })
        .limit(500);

      if (logsEmployeeFilter !== ALL_EMPLOYEES_FILTER) {
        queryBuilder = queryBuilder.eq("employee_id", logsEmployeeFilter);
      }

      const { data, error } = await queryBuilder;
      if (error) throw error;

      setLogs((data ?? []) as any[]);
    } catch (e: any) {
      console.error("[pm] loadPnlChangeLogs error", e);
      setLogsError(e?.message ?? "Failed to load PNL change logs.");
      setLogs([]);
    } finally {
      setLogsLoading(false);
    }
  }

  useEffect(() => {
    if (!showLogs) return;
    void loadPnlChangeLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLogs, logsEmployeeFilter, canAccess]);

  function toggleLogDetails(id: string) {
    setExpandedLogIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (!canAccess) return null;

  return (
    <div className="flex flex-col bg-white h-full overflow-hidden">
      <ProjectManagementHeader
        actorEmail={actorEmail}
        actorId={actorId}
        isAdmin={isAdmin}
        query={query}
        errorMsg={errorMsg}
        onRetryLoad={() => void loadEmployees()}
        onQueryChange={setQuery}
        onOpenLogs={() => setShowLogs(true)}
        onLogout={handleLogout}
        onOpenCreate={() => setShowCreate(true)}
      />

      <div className="flex-1 overflow-auto px-3 pt-3 pb-3">
        <ProjectManagementEmployeesSection
          actorEmailNorm={actorEmailNorm}
          deletingId={deletingId}
          employeeEmail={newEmployeeEmail}
          employeeName={newEmployeeName}
          filteredEmployees={filtered}
          isAdmin={isAdmin}
          loading={loading}
          navyHex={NAVY}
          onCancelCreate={() => {
            if (savingCreate) return;
            setShowCreate(false);
            setNewEmployeeName("");
            setNewEmployeeEmail("");
          }}
          onCreate={handleCreateEmployee}
          onDeleteEmployee={(employee) => setPendingDeleteEmployee(employee)}
          onEmployeeEmailChange={setNewEmployeeEmail}
          onEmployeeNameChange={setNewEmployeeName}
          onMessageEmployee={handleMessageEmployee}
          onOpenPnl={openPnl}
          onToggleOpen={toggleOpen}
          openId={openId}
          orangeHex={ORANGE}
          savingCreate={savingCreate}
          showCreate={showCreate}
          summaryByEmpId={summaryByEmpId}
          summaryLoadingByEmpId={summaryLoadingByEmpId}
        />
      </div>

      {showLogs ? (
        <ProjectManagementLogsDrawer
          expandedLogIds={expandedLogIds}
          loading={logsLoading}
          logs={logs}
          logsEmployeeFilter={logsEmployeeFilter}
          error={logsError}
          visibleEmployees={visibleEmployees}
          onClose={() => setShowLogs(false)}
          onRefresh={loadPnlChangeLogs}
          onToggleLogDetails={toggleLogDetails}
          onLogsEmployeeFilterChange={setLogsEmployeeFilter}
        />
      ) : null}

      <ConfirmDialog
        open={!!pendingDeleteEmployee}
        title="Delete employee section"
        message={
          pendingDeleteEmployee
            ? `Delete (deactivate) "${pendingDeleteEmployee.name}"?\n\nThis will hide the section.`
            : ""
        }
        confirmLabel="Delete section"
        busy={!!deletingId}
        onCancel={() => {
          if (deletingId) return;
          setPendingDeleteEmployee(null);
        }}
        onConfirm={() => {
          if (!pendingDeleteEmployee) return;
          void handleDeleteEmployee(pendingDeleteEmployee);
        }}
      />
    </div>
  );
}
