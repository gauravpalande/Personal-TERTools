import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../supabaseClient";
import * as XLSX from "xlsx";
import {
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";
import { PnlReportStatusBar } from "./PnlReportStatusBar";
import { PnlReportTable } from "./PnlReportTable";
import { PnlReportToolbar } from "./PnlReportToolbar";
import {
  PM_PATH,
  PNL_RETURN_TO_KEY,
  applyPnlRowPatch,
  calcJobCost,
  calcMarginPct,
  formatMoney,
  isUuid,
  normalizeRow,
  removePnlRow,
  sanitizeReturnTo,
  toInt,
  toNumber,
  type PnlDbRow,
  type PnlReportPageProps,
} from "./pnlReportPageUtils";

const ORANGE = "#ff5a00";
const NAVY = "#0a2a5e";

export default function PnlReportPage(props: PnlReportPageProps) {
  const { setSubtitle, actorEmail, actorId } = props;
  const { empId } = useParams();
  const employeeId = empId ?? "";
  const nav = useNavigate();
  const location = useLocation();

  const actorEmailSafe = (actorEmail ?? "").trim() || null;
  const actorIdTrim = (actorId ?? "").trim();
  const actorIdSafe = actorIdTrim && isUuid(actorIdTrim) ? actorIdTrim : null;

  const searchParams = new URLSearchParams(location.search);
  const qpReturnTo = searchParams.get("returnTo");
  const stateReturnTo = (location.state as any)?.returnTo;

  let ssReturnTo: string | null = null;
  try {
    ssReturnTo = sessionStorage.getItem(PNL_RETURN_TO_KEY);
  } catch {
    ssReturnTo = null;
  }

  const returnTo =
    sanitizeReturnTo(stateReturnTo) ||
    sanitizeReturnTo(qpReturnTo) ||
    sanitizeReturnTo(ssReturnTo) ||
    "";

  const [employeeName, setEmployeeName] = useState<string>("PNL Report");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<PnlDbRow[]>([]);
  const saveTimer = useRef<number | null>(null);
  const inFlightSave = useRef<Promise<void> | null>(null);

  const totals = useMemo(() => {
    const contractTotal = rows.reduce((a, r) => a + (r.contract_amount || 0), 0);
    const totalCors = rows.reduce((a, r) => a + (r.total_cors || 0), 0);
    const corsAmtTotal = rows.reduce((a, r) => a + (r.cors_amount || 0), 0);
    const jobCostTotal = rows.reduce((a, r) => a + calcJobCost(r), 0);
    const margins = rows.map(calcMarginPct).filter((m) => Number.isFinite(m));
    const avgMargin = margins.length
      ? margins.reduce((a, b) => a + b, 0) / margins.length
      : 0;

    return { contractTotal, totalCors, corsAmtTotal, jobCostTotal, avgMargin };
  }, [rows]);

  function handleBack() {
    if (returnTo) {
      nav(returnTo, { replace: true });
      return;
    }

    try {
      if (window.history.length > 1) {
        nav(-1);
        return;
      }
    } catch {
      // ignore
    }

    nav(PM_PATH, { replace: true });
  }

  async function handleLogout() {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    } finally {
      nav("/login", { replace: true });
    }
  }

  async function loadEmployeeHeader() {
    const { data } = await supabase
      .from("pm_employees")
      .select("id, full_name")
      .eq("id", employeeId)
      .single();

    const name = data?.full_name ?? "PNL Report";
    setEmployeeName(name);
    setSubtitle?.(`PNL - ${name}`);
  }

  async function loadRows() {
    setLoading(true);
    setErrorMsg(null);

    try {
      await loadEmployeeHeader();

      const { data, error } = await supabase
        .from("pm_pnl_rows")
        .select(
          "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
        )
        .eq("employee_id", employeeId)
        .order("row_order", { ascending: true });

      if (error) throw error;

      const mapped = (data ?? []).map(normalizeRow);
      if (mapped.length === 0) {
        const insertPayload: any = {
          employee_id: employeeId,
          row_order: 0,
          job_number: "",
          job_name: "",
          contract_amount: 0,
          materials: 0,
          labor: 0,
          equipment: 0,
          subcontract: 0,
          other: 0,
          total_cors: 0,
          cors_amount: 0,
          last_actor_email: actorEmailSafe,
          last_actor_id: actorIdSafe,
        };

        const { data: inserted, error: insertError } = await supabase
          .from("pm_pnl_rows")
          .insert(insertPayload)
          .select(
            "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
          )
          .single();

        if (insertError) throw insertError;
        setRows([normalizeRow(inserted)]);
      } else {
        setRows(mapped);
      }
    } catch (e: any) {
      console.error("[pnl] load error", e);
      setErrorMsg(e?.message ?? "Failed to load PNL rows.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!employeeId) return;

    void loadRows();

    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      setSubtitle?.("");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId]);

  function scheduleSave(nextRows: PnlDbRow[]) {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void saveAll(nextRows);
    }, 600);
  }

  async function saveAll(nextRows: PnlDbRow[]) {
    if (inFlightSave.current) {
      await inFlightSave.current.catch(() => {});
    }

    const savePromise = (async () => {
      setSaving(true);
      setErrorMsg(null);

      try {
        const tmpRows = nextRows.filter((row) => row.id.startsWith("tmp_"));
        const tmpIdMap = new Map<string, string>();

        if (tmpRows.length > 0) {
          const insertPayload = tmpRows.map((row) => ({
            employee_id: employeeId,
            row_order: row.row_order,
            job_number: row.job_number ?? "",
            job_name: row.job_name ?? "",
            contract_amount: toNumber(row.contract_amount),
            materials: toNumber(row.materials),
            labor: toNumber(row.labor),
            equipment: toNumber(row.equipment),
            subcontract: toNumber(row.subcontract),
            other: toNumber(row.other),
            total_cors: toInt(row.total_cors),
            cors_amount: toNumber(row.cors_amount),
            last_actor_email: actorEmailSafe,
            last_actor_id: actorIdSafe,
          }));

          const { data: inserted, error: insertError } = await supabase
            .from("pm_pnl_rows")
            .insert(insertPayload)
            .select(
              "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
            );

          if (insertError) throw insertError;

          const insertedRows = (inserted ?? []).map(normalizeRow);
          tmpRows.forEach((tmpRow) => {
            const match = insertedRows.find(
              (insertedRow) =>
                insertedRow.row_order === tmpRow.row_order &&
                String(insertedRow.job_number ?? "") ===
                  String(tmpRow.job_number ?? "") &&
                String(insertedRow.job_name ?? "") ===
                  String(tmpRow.job_name ?? "") &&
                toNumber(insertedRow.contract_amount) ===
                  toNumber(tmpRow.contract_amount),
            );
            if (match) tmpIdMap.set(tmpRow.id, match.id);
          });

          if (tmpIdMap.size !== tmpRows.length) {
            await loadRows();
            return;
          }
        }

        const normalizedRows = nextRows.map((row, index) => ({
          id: row.id.startsWith("tmp_") ? tmpIdMap.get(row.id)! : row.id,
          employee_id: employeeId,
          row_order: index,
          job_number: row.job_number ?? "",
          job_name: row.job_name ?? "",
          contract_amount: toNumber(row.contract_amount),
          materials: toNumber(row.materials),
          labor: toNumber(row.labor),
          equipment: toNumber(row.equipment),
          subcontract: toNumber(row.subcontract),
          other: toNumber(row.other),
          total_cors: toInt(row.total_cors),
          cors_amount: toNumber(row.cors_amount),
          last_actor_email: actorEmailSafe,
          last_actor_id: actorIdSafe,
        }));

        const { data, error } = await supabase
          .from("pm_pnl_rows")
          .upsert(normalizedRows, { onConflict: "id" })
          .select(
            "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
          );

        if (error) throw error;

        const saved = (data ?? []).map(normalizeRow);
        saved.sort((a, b) => (a.row_order ?? 0) - (b.row_order ?? 0));
        setRows(saved);
      } catch (e: any) {
        console.error("[pnl] save error", e);
        setErrorMsg(e?.message ?? "Failed to save PNL rows.");
      } finally {
        setSaving(false);
      }
    })();

    inFlightSave.current = savePromise;
    await savePromise;
    inFlightSave.current = null;
  }

  function updateCell(rowId: string, patch: Partial<PnlDbRow>) {
    setRows((prev) => {
      const next = applyPnlRowPatch(prev, rowId, patch);
      scheduleSave(next);
      return next;
    });
  }

  async function addRow() {
    try {
      setSaving(true);
      setErrorMsg(null);

      const nextOrder = rows.length;
      const insertPayload: any = {
        employee_id: employeeId,
        row_order: nextOrder,
        job_number: "",
        job_name: "",
        contract_amount: 0,
        materials: 0,
        labor: 0,
        equipment: 0,
        subcontract: 0,
        other: 0,
        total_cors: 0,
        cors_amount: 0,
        last_actor_email: actorEmailSafe,
        last_actor_id: actorIdSafe,
      };

      const { data: inserted, error } = await supabase
        .from("pm_pnl_rows")
        .insert(insertPayload)
        .select(
          "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
        )
        .single();

      if (error) throw error;

      const newRow = normalizeRow(inserted);
      const next = [...rows, newRow];
      setRows(next);
      scheduleSave(next);
    } catch (e: any) {
      console.error("[pnl] addRow error", e);
      setErrorMsg(e?.message ?? "Failed to add row.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRow(rowId: string) {
    const finalRows = removePnlRow(rows, rowId, employeeId);
    setRows(finalRows);

    try {
      if (!rowId.startsWith("tmp_")) {
        const { error } = await supabase.rpc("pm_delete_pnl_row", {
          p_row_id: rowId,
          p_actor_email: actorEmailSafe,
          p_actor_id: actorIdSafe,
        });
        if (error) throw error;
      }

      if (finalRows.length === 1 && finalRows[0].id.startsWith("tmp_")) {
        const insertPayload: any = {
          employee_id: employeeId,
          row_order: 0,
          job_number: "",
          job_name: "",
          contract_amount: 0,
          materials: 0,
          labor: 0,
          equipment: 0,
          subcontract: 0,
          other: 0,
          total_cors: 0,
          cors_amount: 0,
          last_actor_email: actorEmailSafe,
          last_actor_id: actorIdSafe,
        };

        const { data: inserted, error: insertError } = await supabase
          .from("pm_pnl_rows")
          .insert(insertPayload)
          .select(
            "id, employee_id, row_order, job_number, job_name, contract_amount, materials, labor, equipment, subcontract, other, total_cors, cors_amount",
          )
          .single();

        if (insertError) throw insertError;
        setRows([normalizeRow(inserted)]);
        return;
      }

      scheduleSave(finalRows);
    } catch (e: any) {
      console.warn("[pnl] delete warn", e);
      setErrorMsg(e?.message ?? "Failed to delete row.");
    }
  }

  function downloadExcel() {
    const headers = [
      "Job Number",
      "Job Name",
      "Contract Amount",
      "Materials",
      "Labor",
      "Equipment",
      "Subcontract",
      "Other",
      "Total CORs",
      "CORs Amount",
      "Job Cost Totals",
      "Margin %",
    ];

    const aoa: any[][] = [headers];

    rows.forEach((row, index) => {
      const excelRow = index + 2;
      aoa.push([
        row.job_number,
        row.job_name,
        row.contract_amount,
        row.materials,
        row.labor,
        row.equipment,
        row.subcontract,
        row.other,
        row.total_cors,
        row.cors_amount,
        calcJobCost(row),
        {
          f: `=((C${excelRow}+J${excelRow})-K${excelRow})/(C${excelRow}+J${excelRow})`,
        },
      ]);
    });

    const firstDataRow = 2;
    const lastDataRow = rows.length + 1;
    const totalsRow: any[] = new Array(12).fill(null);
    totalsRow[1] = "TOTALS";
    totalsRow[2] = { f: `=SUM(C${firstDataRow}:C${lastDataRow})` };
    totalsRow[8] = { f: `=SUM(I${firstDataRow}:I${lastDataRow})` };
    totalsRow[9] = { f: `=SUM(J${firstDataRow}:J${lastDataRow})` };
    totalsRow[10] = { f: `=SUM(K${firstDataRow}:K${lastDataRow})` };
    aoa.push(totalsRow);

    const avgRow: any[] = new Array(12).fill(null);
    avgRow[1] = "AVERAGE MARGIN %";
    avgRow[11] = { f: `=AVERAGE(L${firstDataRow}:L${lastDataRow})` };
    aoa.push(avgRow);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 55 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 12 },
      { wch: 14 },
      { wch: 16 },
      { wch: 10 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Project Report");
    XLSX.writeFile(wb, `PNL Reports - ${employeeName}.xlsx`);
  }

  if (!employeeId) {
    return (
      <div className="p-6">
        <StateBlock
          title="Missing employee id"
          detail="Open this page from Project Management so the report can target a specific employee."
          tone="error"
        />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      <PnlReportToolbar
        employeeName={employeeName}
        errorMsg={errorMsg}
        onBack={handleBack}
        onAddRow={addRow}
        onDownloadExcel={downloadExcel}
        onLogout={handleLogout}
      />

      <PnlReportStatusBar
        loading={loading}
        saving={saving}
        contractTotal={formatMoney(totals.contractTotal)}
        jobCostTotal={formatMoney(totals.jobCostTotal)}
        avgMargin={`${totals.avgMargin.toFixed(2)}%`}
      />

      <div className="flex-1 overflow-auto p-4">
        {errorMsg ? <StatusBanner tone="error">{errorMsg}</StatusBanner> : null}
        {loading ? (
          <StateBlock
            title="Loading PNL rows..."
            detail="Pulling the latest report rows and summaries from the database."
            tone="loading"
          />
        ) : (
          <PnlReportTable
            rows={rows}
            totals={totals}
            onUpdateCell={updateCell}
            onDeleteRow={deleteRow}
          />
        )}
      </div>

      <div
        className="border-t px-4 py-3 flex items-center justify-between"
        style={{ background: NAVY }}
      >
        <div className="text-white text-xs">
          Tip: paste values like Excel - auto-saves to DB.
        </div>
        <button
          type="button"
          onClick={downloadExcel}
          className="rounded-md px-3 py-2 text-xs font-semibold text-white"
          style={{ background: ORANGE }}
        >
          Download Excel
        </button>
      </div>
    </div>
  );
}
