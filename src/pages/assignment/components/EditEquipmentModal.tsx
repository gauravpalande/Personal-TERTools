import React, { useEffect, useState } from "react";
import { supabase } from "../../../supabaseClient";

export type EquipmentEditable = {
  id: string;
  eqpt_no: string;
  category_id: string | null;
  make: string | null;
  model: string | null;
  model_number: string | null;
  license: string | null;
  serial_number: string | null;
  vin: string | null;
  engine_tier: string | null;
  ein: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  insured_amount: number | null;
  purchased_from: string | null;
  teletrac: string | null;
  dashcams: string | null;
  crew: string | null;
  location: string | null;
  notes: string | null;
};

type EquipmentCategory = { id: string; name: string };

type EditEquipmentModalProps = {
  open: boolean;
  equipment: EquipmentEditable | null;
  categories: EquipmentCategory[];
  onClose: () => void;
  onUpdated: (eq: EquipmentEditable) => void;
  onDeleted?: (id: string) => void;
};

function toNullIfEmpty(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

function parseMoney(s: string): number | null {
  const cleaned = (s ?? "").replace(/[\$,]/g, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function EditEquipmentModal({
  open,
  equipment,
  categories,
  onClose,
  onUpdated,
  onDeleted,
}: EditEquipmentModalProps) {
  const [form, setForm] = useState<EquipmentEditable | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [purchasePriceInput, setPurchasePriceInput] = useState("");
  const [insuredAmountInput, setInsuredAmountInput] = useState("");

  useEffect(() => {
    if (!open || !equipment) {
      setForm(null);
      setErrorMsg(null);
      setSaving(false);
      setDeleting(false);
      setConfirmDelete(false);
      setPurchasePriceInput("");
      setInsuredAmountInput("");
      return;
    }
    setForm({ ...equipment });
    setPurchasePriceInput(
      equipment.purchase_price == null ? "" : String(equipment.purchase_price),
    );
    setInsuredAmountInput(
      equipment.insured_amount == null ? "" : String(equipment.insured_amount),
    );
    setConfirmDelete(false);
  }, [open, equipment]);

  if (!open || !form) return null;

  const disableAll = saving || deleting;

  async function getActorForLogs(): Promise<string | null> {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;

      const u = data?.user;
      if (!u) return null;

      return (u.email ?? "").trim() || (u.id ?? "").trim() || null;
    } catch {
      return null;
    }
  }

  function buildEquipmentLogName(eq: {
    eqpt_no?: string | null;
    make?: string | null;
    model?: string | null;
    model_number?: string | null;
  }) {
    return (
      String(eq.eqpt_no ?? "").trim() ||
      [eq.make, eq.model, eq.model_number]
        .map((x) => String(x ?? "").trim())
        .filter(Boolean)
        .join(" - ") ||
      "Equipment"
    );
  }

  const handleChange =
    (field: keyof EquipmentEditable) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      const value = e.target.value;
      if (confirmDelete) setConfirmDelete(false);

      if (field === "category_id") {
        setForm((prev) =>
          prev ? { ...prev, category_id: value ? value : null } : prev,
        );
        return;
      }

      setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
    };

  const handleSave = async () => {
    if (!form) return;
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        eqpt_no: (form.eqpt_no ?? "").trim(),
        category_id: form.category_id ? form.category_id : null,
        make: toNullIfEmpty(form.make),
        model: toNullIfEmpty(form.model),
        model_number: toNullIfEmpty(form.model_number),
        license: toNullIfEmpty(form.license),
        serial_number: toNullIfEmpty(form.serial_number),
        vin: toNullIfEmpty(form.vin),
        engine_tier: toNullIfEmpty(form.engine_tier),
        ein: toNullIfEmpty(form.ein),
        purchase_date: toNullIfEmpty(form.purchase_date),
        purchase_price: parseMoney(purchasePriceInput),
        insured_amount: parseMoney(insuredAmountInput),
        purchased_from: toNullIfEmpty(form.purchased_from),
        teletrac: toNullIfEmpty(form.teletrac),
        dashcams: toNullIfEmpty(form.dashcams),
        crew: toNullIfEmpty(form.crew),
        location: toNullIfEmpty(form.location),
        notes: toNullIfEmpty(form.notes),
      };

      if (!payload.eqpt_no) {
        setErrorMsg("Eqpt # is required.");
        setSaving(false);
        return;
      }

      const { data: updatedRows, error: updateErr } = await supabase!
        .from("equipment")
        .update(payload)
        .eq("id", form.id)
        .select(
          "id, eqpt_no, category_id, make, model, model_number, license, serial_number, vin, engine_tier, ein, purchase_date, purchase_price, insured_amount, purchased_from, teletrac, dashcams, crew, location, notes",
        );

      if (updateErr) throw updateErr;

      const row = Array.isArray(updatedRows) ? updatedRows[0] : null;
      if (!row) throw new Error("No updated equipment row returned.");

      const updated: EquipmentEditable = {
        id: row.id,
        eqpt_no: row.eqpt_no,
        category_id: row.category_id ?? null,
        make: row.make ?? null,
        model: row.model ?? null,
        model_number: row.model_number ?? null,
        license: row.license ?? null,
        serial_number: row.serial_number ?? null,
        vin: row.vin ?? null,
        engine_tier: row.engine_tier ?? null,
        ein: row.ein ?? null,
        purchase_date: row.purchase_date ?? null,
        purchase_price:
          typeof row.purchase_price === "number"
            ? row.purchase_price
            : parseMoney(String(row.purchase_price ?? "")),
        insured_amount:
          typeof row.insured_amount === "number"
            ? row.insured_amount
            : parseMoney(String(row.insured_amount ?? "")),
        purchased_from: row.purchased_from ?? null,
        teletrac: row.teletrac ?? null,
        dashcams: row.dashcams ?? null,
        crew: row.crew ?? null,
        location: row.location ?? null,
        notes: row.notes ?? null,
      };

      try {
        const actor = await getActorForLogs();

        const { error: logErr } = await supabase
          .from("assignment_logs")
          .insert({
            at: new Date().toISOString(),
            actor,
            target_type: "EQUIPMENT",
            target_id: updated.id,
            target_name: buildEquipmentLogName(updated),
            from_project_id: null,
            to_project_id: null,
            from_project_name: null,
            to_project_name: null,
            action: "EQUIPMENT_UPDATE",
            meta: {
              before: equipment,
              after: updated,
            },
          });

        if (logErr) {
          console.error("[equipment] update log insert failed", logErr);
        }
      } catch (logErr) {
        console.error("[equipment] update log error", logErr);
      }

      onUpdated(updated);
      onClose();
    } catch (e: any) {
      console.error("[equipment] update failed", e);
      setErrorMsg(e?.message ?? "Failed to save equipment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!form) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setErrorMsg(null);

    const deletedEquipmentSnapshot = {
      id: form.id,
      eqpt_no: form.eqpt_no ?? null,
      category_id: form.category_id ?? null,
      make: form.make ?? null,
      model: form.model ?? null,
      model_number: form.model_number ?? null,
      license: form.license ?? null,
      serial_number: form.serial_number ?? null,
      vin: form.vin ?? null,
      engine_tier: form.engine_tier ?? null,
      ein: form.ein ?? null,
      purchase_date: form.purchase_date ?? null,
      purchase_price: parseMoney(purchasePriceInput),
      insured_amount: parseMoney(insuredAmountInput),
      purchased_from: form.purchased_from ?? null,
      teletrac: form.teletrac ?? null,
      dashcams: form.dashcams ?? null,
      crew: form.crew ?? null,
      location: form.location ?? null,
      notes: form.notes ?? null,
    };

    try {
      const { error: delErr } = await supabase
        .from("equipment")
        .delete()
        .eq("id", form.id);

      if (delErr) throw delErr;

      try {
        const actor = await getActorForLogs();

        const { error: logErr } = await supabase
          .from("assignment_logs")
          .insert({
            at: new Date().toISOString(),
            actor,
            target_type: "EQUIPMENT",
            target_id: form.id,
            target_name: buildEquipmentLogName(deletedEquipmentSnapshot),
            from_project_id: null,
            to_project_id: null,
            from_project_name: null,
            to_project_name: null,
            action: "EQUIPMENT_DELETE",
            meta: {
              before: deletedEquipmentSnapshot,
              after: null,
            },
          });

        if (logErr) {
          console.error("[equipment] delete log insert failed", logErr);
        }
      } catch (logErr) {
        console.error("[equipment] delete log error", logErr);
      }
      onDeleted?.(form.id);
      onClose();
    } catch (e: any) {
      console.error("[equipment] delete failed", e);
      setErrorMsg(e?.message ?? "Failed to delete equipment.");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const eqpt = form.eqpt_no?.trim();
  const model = form.model?.trim() ?? "";
  const make = form.make?.trim() ?? "";
  const titleParts: string[] = [];
  if (eqpt) titleParts.push(eqpt);
  if (model) titleParts.push(model);
  if (make) titleParts.push(make);
  const displayTitle = titleParts.length ? titleParts.join(" - ") : "Equipment";

  return (
    <div className="fixed inset-0 z-[999] bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => !disableAll && onClose()}
      />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative w-full max-w-3xl rounded-xl bg-white shadow-lg text-sm",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold">
                Edit equipment - {displayTitle}
              </h2>
              <button
                className="text-xs text-slate-500 hover:text-slate-800"
                onClick={onClose}
                disabled={disableAll}
              >
                Close
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 [-webkit-overflow-scrolling:touch]">
            {errorMsg && (
              <div className="mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            {/* your fields unchanged */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Eqpt #
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.eqpt_no}
                  onChange={handleChange("eqpt_no")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Category
                </label>
                <select
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.category_id ?? ""}
                  onChange={handleChange("category_id")}
                >
                  <option value="">(none)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Make
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.make ?? ""}
                  onChange={handleChange("make")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Model
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.model ?? ""}
                  onChange={handleChange("model")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Model #
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.model_number ?? ""}
                  onChange={handleChange("model_number")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  License
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.license ?? ""}
                  onChange={handleChange("license")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Serial #
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.serial_number ?? ""}
                  onChange={handleChange("serial_number")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  VIN
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.vin ?? ""}
                  onChange={handleChange("vin")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Engine tier
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.engine_tier ?? ""}
                  onChange={handleChange("engine_tier")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  EIN / PERP
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.ein ?? ""}
                  onChange={handleChange("ein")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Purchase date (YYYY-MM-DD)
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.purchase_date ?? ""}
                  onChange={handleChange("purchase_date")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Purchase price
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={purchasePriceInput}
                  onChange={(e) => {
                    if (confirmDelete) setConfirmDelete(false);
                    setPurchasePriceInput(e.target.value);
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Insured amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={insuredAmountInput}
                  onChange={(e) => {
                    if (confirmDelete) setConfirmDelete(false);
                    setInsuredAmountInput(e.target.value);
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Purchased from
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.purchased_from ?? ""}
                  onChange={handleChange("purchased_from")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Teletrac
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.teletrac ?? ""}
                  onChange={handleChange("teletrac")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Dashcams
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.dashcams ?? ""}
                  onChange={handleChange("dashcams")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Crew
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.crew ?? ""}
                  onChange={handleChange("crew")}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Location
                </label>
                <input
                  className="w-full rounded border px-2 py-1 text-sm"
                  value={form.location ?? ""}
                  onChange={handleChange("location")}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Notes
                </label>
                <textarea
                  className="w-full rounded border px-2 py-1 text-sm"
                  rows={3}
                  value={form.notes ?? ""}
                  onChange={handleChange("notes")}
                />
              </div>
            </div>

            <div className="h-2" />
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex items-center justify-between gap-2">
              <button
                className={[
                  "rounded border px-3 py-2 text-xs font-semibold",
                  confirmDelete
                    ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                    : "border-red-200 text-red-700 hover:bg-red-50",
                ].join(" ")}
                onClick={handleDelete}
                disabled={disableAll}
              >
                {deleting
                  ? "Deleting..."
                  : confirmDelete
                    ? "Confirm Delete"
                    : "Delete"}
              </button>

              <div className="flex justify-end gap-2">
                <button
                  className="rounded border px-3 py-2 text-xs text-slate-700 hover:bg-slate-100"
                  onClick={onClose}
                  disabled={disableAll}
                >
                  Cancel
                </button>
                <button
                  className="rounded bg-[#0a2a5e] px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  onClick={handleSave}
                  disabled={disableAll}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
