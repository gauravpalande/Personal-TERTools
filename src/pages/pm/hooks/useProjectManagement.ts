import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { PmPnlRow, PmSection } from "../types";
import { pmScope, isPmAdminEmail, normalizeEmail } from "../utils/pmAccess";

function normalizeRow(r: any): PmPnlRow {
  return {
    id: r.id,
    section_id: r.section_id,
    row_order: r.row_order ?? 0,

    job_number: r.job_number ?? null,
    job_name: r.job_name ?? null,

    contract_amount: r.contract_amount ?? null,
    materials: r.materials ?? null,
    labor: r.labor ?? null,
    equipment: r.equipment ?? null,
    trucking: r.trucking ?? null,
    subcontract: r.subcontract ?? null,
    other: r.other ?? null,

    cors_amount: r.cors_amount ?? null,
    job_cost_totals: r.job_cost_totals ?? null,

    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export function useProjectManagement() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewerEmail, setViewerEmail] = useState<string>("");
  const scope = useMemo(() => pmScope(viewerEmail), [viewerEmail]);
  const isAdmin = useMemo(() => isPmAdminEmail(viewerEmail), [viewerEmail]);

  const [sections, setSections] = useState<PmSection[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  const [rows, setRows] = useState<PmPnlRow[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        setViewerEmail(data.user?.email ?? "");
      } catch (e) {
        console.warn("[pm] failed to read viewer email", e);
        setViewerEmail("");
      }
    })();
  }, []);

  async function loadSections() {
    try {
      setLoading(true);
      setErrorMsg(null);

      if (scope === "none") {
        setSections([]);
        setActiveSectionId(null);
        return;
      }

      // RLS should enforce:
      // - admin: all sections
      // - self-only: only their section
      const { data, error } = await supabase
        .from("pm_sections")
        .select("id, owner_email, owner_name, created_at")
        .order("owner_name", { ascending: true });

      if (error) throw error;

      const list = (data ?? []) as PmSection[];
      setSections(list);

      if (!activeSectionId) {
        const my = list.find(
          (s) => normalizeEmail(s.owner_email) === normalizeEmail(viewerEmail),
        );
        setActiveSectionId((my?.id ?? list[0]?.id) || null);
      }
    } catch (e: any) {
      console.error("[pm] loadSections error", e);
      setErrorMsg(e?.message ?? "Failed to load Project management sections.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRows(sectionId: string) {
    try {
      setRowsLoading(true);
      setRowsError(null);

      if (scope === "none") {
        setRows([]);
        return;
      }

      const { data, error } = await supabase
        .from("pm_pnl_rows")
        .select("*")
        .eq("section_id", sectionId)
        .order("row_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) throw error;

      setRows((data ?? []).map(normalizeRow));
    } catch (e: any) {
      console.error("[pm] loadRows error", e);
      setRowsError(e?.message ?? "Failed to load PNL rows.");
      setRows([]);
    } finally {
      setRowsLoading(false);
    }
  }

  useEffect(() => {
    void loadSections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerEmail]);

  useEffect(() => {
    if (!activeSectionId) return;
    void loadRows(activeSectionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSectionId]);

  async function createSection(ownerName: string, ownerEmail: string) {
    if (!isAdmin) {
      alert("Only admins can create new sections.");
      return;
    }

    const name = ownerName.trim();
    const email = ownerEmail.trim();

    if (!name || !email) {
      alert("Please enter employee name and email.");
      return;
    }

    const { data, error } = await supabase
      .from("pm_sections")
      .insert({ owner_name: name, owner_email: email })
      .select("id, owner_email, owner_name, created_at")
      .single();

    if (error) {
      alert(error.message ?? "Failed to create section.");
      return;
    }

    setSections((prev) => {
      const next = [...prev, data as PmSection];
      next.sort((a, b) => a.owner_name.localeCompare(b.owner_name));
      return next;
    });
    setActiveSectionId((data as PmSection).id);
  }

  async function addRow(sectionId: string) {
    if (scope === "none") return;

    const nextOrder =
      rows.length === 0 ? 1 : Math.max(...rows.map((r) => r.row_order ?? 0)) + 1;

    const { data, error } = await supabase
      .from("pm_pnl_rows")
      .insert({
        section_id: sectionId,
        row_order: nextOrder,
        job_number: null,
        job_name: null,
        contract_amount: null,
        materials: null,
        labor: null,
        equipment: null,
        trucking: null,
        subcontract: null,
        other: null,
        cors_amount: null,
        job_cost_totals: null,
      })
      .select("*")
      .single();

    if (error) {
      alert(error.message ?? "Failed to add row.");
      return;
    }

    setRows((prev) => [...prev, normalizeRow(data)]);
  }

  async function deleteRow(rowId: string) {
    if (scope === "none") return;

    const ok = window.confirm("Delete this row?");
    if (!ok) return;

    setRows((prev) => prev.filter((r) => r.id !== rowId));

    const { error } = await supabase.from("pm_pnl_rows").delete().eq("id", rowId);
    if (error) {
      alert(error.message ?? "Failed to delete row. Reloading...");
      if (activeSectionId) void loadRows(activeSectionId);
    }
  }

  async function updateRow(rowId: string, patch: Partial<PmPnlRow>) {
    if (scope === "none") return;

    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));

    const payload: any = {};
    for (const k of Object.keys(patch)) {
      if (k === "id" || k === "section_id" || k === "created_at" || k === "updated_at") continue;
      payload[k] = (patch as any)[k];
    }

    const { error } = await supabase.from("pm_pnl_rows").update(payload).eq("id", rowId);
    if (error) {
      alert(error.message ?? "Failed to save row. Reloading...");
      if (activeSectionId) void loadRows(activeSectionId);
    }
  }

  return {
    loading,
    errorMsg,

    viewerEmail,
    isAdmin,

    sections,
    activeSectionId,
    setActiveSectionId,

    rows,
    rowsLoading,
    rowsError,

    reloadSections: loadSections,
    reloadRows: () => (activeSectionId ? loadRows(activeSectionId) : Promise.resolve()),

    createSection,
    addRow,
    deleteRow,
    updateRow,
  };
}
