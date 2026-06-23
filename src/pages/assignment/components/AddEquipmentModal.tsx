// components/AddEquipmentModal.tsx
import { useEffect, useRef, useState } from "react";
import { supabase } from "../../../supabaseClient";

export type NewEquipment = {
  id: string;
  eqpt_no: string | null;
  category_id: string | null;
  category_name: string | null;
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

type CategoryRow = {
  id: string;
  name: string;
};

type AddEquipmentModalProps = {
  open: boolean;
  categories: CategoryRow[];
  defaultCategoryId?: string | null;
  onClose: () => void;
  onCreated: (eq: NewEquipment) => void;
};

function isUniqueViolation(err: any) {
  // Postgres unique_violation = 23505
  return (
    err?.code === "23505" ||
    String(err?.message ?? "").includes("duplicate key value")
  );
}

function friendlyDuplicateEqptMsg(eqptNo: string) {
  return `Eqpt # "${eqptNo}" already exists. Please use a different Eqpt #.`;
}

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
    eq.eqpt_no?.trim() ||
    [eq.make, eq.model, eq.model_number]
      .map((x) => String(x ?? "").trim())
      .filter(Boolean)
      .join(" - ") ||
    "Equipment"
  );
}

export function AddEquipmentModal({
  open,
  categories,
  defaultCategoryId = null,
  onClose,
  onCreated,
}: AddEquipmentModalProps) {
  const [eqptNo, setEqptNo] = useState("");
  const [categoryId, setCategoryId] = useState<string | "">(
    defaultCategoryId || "",
  );
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  const [license, setLicense] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [vin, setVin] = useState("");
  const [engineTier, setEngineTier] = useState("");
  const [ein, setEin] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [insuredAmount, setInsuredAmount] = useState("");
  const [purchasedFrom, setPurchasedFrom] = useState("");
  const [teletrac, setTeletrac] = useState("");
  const [dashcams, setDashcams] = useState("");
  const [crew, setCrew] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const eqptInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setCategoryId(defaultCategoryId || "");
      setErr(null);
      // small delay to ensure mounted before focus
      setTimeout(() => eqptInputRef.current?.focus(), 0);
    }
  }, [open, defaultCategoryId]);

  if (!open) return null;

  const canSubmit =
    (eqptNo.trim() || make.trim() || model.trim() || modelNumber.trim()) &&
    !loading;

  function parseNumberOrNull(v: string): number | null {
    const n = parseFloat(v.trim());
    return Number.isFinite(n) ? n : null;
  }

  async function handleSave() {
    if (!canSubmit) return;

    setLoading(true);
    setErr(null);

    // Keep current behavior: eqpt_no can be null, but if provided we validate uniqueness
    const eqptNoTrim = eqptNo.trim();

    try {
      // OK: Pre-check to avoid Postgres unique constraint error + allow instant friendly message
      if (eqptNoTrim) {
        const { data: existing, error: existsErr } = await supabase
          .from("equipment")
          .select("id")
          .eq("eqpt_no", eqptNoTrim)
          .limit(1);

        if (existsErr) {
          throw existsErr;
        }

        const existsRow = Array.isArray(existing) ? existing[0] : null;
        if (existsRow?.id) {
          setErr(friendlyDuplicateEqptMsg(eqptNoTrim));
          setLoading(false);
          eqptInputRef.current?.focus();
          return;
        }
      }

      const payload: any = {
        eqpt_no: eqptNoTrim || null,
        category_id: categoryId || null,
        make: make.trim() || null,
        model: model.trim() || null,
        model_number: modelNumber.trim() || null,
        license: license.trim() || null,
        serial_number: serialNumber.trim() || null,
        vin: vin.trim() || null,
        engine_tier: engineTier.trim() || null,
        ein: ein.trim() || null,
        purchase_date: purchaseDate.trim() || null,
        purchase_price: purchasePrice.trim()
          ? parseNumberOrNull(purchasePrice)
          : null,
        insured_amount: insuredAmount.trim()
          ? parseNumberOrNull(insuredAmount)
          : null,
        purchased_from: purchasedFrom.trim() || null,
        teletrac: teletrac.trim() || null,
        dashcams: dashcams.trim() || null,
        crew: crew.trim() || null,
        location: location.trim() || null,
        notes: notes.trim() || null,
      };

      const { data, error } = await supabase
        .from("equipment")
        .insert(payload)
        .select(
          "id, eqpt_no, category_id, make, model, model_number, license, serial_number, vin, engine_tier, ein, purchase_date, purchase_price, insured_amount, purchased_from, teletrac, dashcams, crew, location, notes, equipment_categories(name)",
        )
        .limit(1)
        .single();

      if (error) throw error;

      const row = data as any;

      const catName =
        Array.isArray(row?.equipment_categories) &&
        row.equipment_categories.length > 0
          ? (row.equipment_categories[0]?.name ?? null)
          : (row?.equipment_categories?.name ?? null);

      const created: NewEquipment = {
        id: row.id,
        eqpt_no: row.eqpt_no ?? payload.eqpt_no,
        category_id: row.category_id ?? payload.category_id,
        category_name: catName,
        make: row.make ?? payload.make,
        model: row.model ?? payload.model,
        model_number: row.model_number ?? payload.model_number,
        license: row.license ?? payload.license,
        serial_number: row.serial_number ?? payload.serial_number,
        vin: row.vin ?? payload.vin,
        engine_tier: row.engine_tier ?? payload.engine_tier,
        ein: row.ein ?? payload.ein,
        purchase_date: row.purchase_date ?? payload.purchase_date,
        purchase_price: row.purchase_price ?? payload.purchase_price ?? null,
        insured_amount: row.insured_amount ?? payload.insured_amount ?? null,
        purchased_from: row.purchased_from ?? payload.purchased_from,
        teletrac: row.teletrac ?? payload.teletrac,
        dashcams: row.dashcams ?? payload.dashcams,
        crew: row.crew ?? payload.crew,
        location: row.location ?? payload.location,
        notes: row.notes ?? payload.notes,
      };

      onCreated(created);

      try {
        const actor = await getActorForLogs();

        const { error: logErr } = await supabase
          .from("assignment_logs")
          .insert({
            at: new Date().toISOString(),
            actor,
            target_type: "EQUIPMENT",
            target_id: created.id,
            target_name: buildEquipmentLogName(created),
            from_project_id: null,
            to_project_id: null,
            from_project_name: null,
            to_project_name: null,
            action: "EQUIPMENT_CREATE",
            meta: {
              before: null,
              after: created,
            },
          });

        if (logErr) {
          console.error("[AddEquipmentModal] create log insert failed", logErr);
        }
      } catch (logErr) {
        console.error("[AddEquipmentModal] create log error", logErr);
      }

      // reset fields
      setEqptNo("");
      setMake("");
      setModel("");
      setModelNumber("");
      setLicense("");
      setSerialNumber("");
      setVin("");
      setEngineTier("");
      setEin("");
      setPurchaseDate("");
      setPurchasePrice("");
      setInsuredAmount("");
      setPurchasedFrom("");
      setTeletrac("");
      setDashcams("");
      setCrew("");
      setLocation("");
      setNotes("");
      setCategoryId(defaultCategoryId || "");
      setErr(null);

      onClose();
    } catch (e: any) {
      // OK: Friendly unique constraint message (even if race condition happens after pre-check)
      if (isUniqueViolation(e) && eqptNoTrim) {
        setErr(friendlyDuplicateEqptMsg(eqptNoTrim));
        eqptInputRef.current?.focus();
      } else {
        setErr(e?.message ?? "Failed to create equipment");
      }
    } finally {
      setLoading(false);
    }
  }

  const safeX =
    "pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] sm:pl-6 sm:pr-6";

  return (
    <div className="fixed inset-0 z-40 bg-black/40">
      <div className="absolute inset-0" onClick={() => !loading && onClose()} />

      {/* On mobile, make it true full-screen so it never gets cut.
          On sm+, keep it centered with max-height. */}
      <div className="flex h-[100dvh] w-full items-stretch justify-center p-0 sm:items-center sm:p-4">
        <div
          className={[
            "relative z-10 w-full bg-white shadow-xl border",
            // Mobile: full screen
            "h-[100dvh] max-h-[100dvh] rounded-none",
            // Desktop: centered card
            "sm:h-auto sm:max-w-3xl sm:rounded-xl sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div
            className={[
              "sticky top-0 z-10 bg-white border-b",
              safeX,
              "pt-[calc(env(safe-area-inset-top)+1rem)] pb-4",
            ].join(" ")}
          >
            <div className="flex items-center justify-between">
              <div className="text-lg font-semibold">Add equipment</div>
              <button
                className="text-xs text-slate-500 hover:text-slate-700"
                type="button"
                onClick={() => !loading && onClose()}
              >
                Close
              </button>
            </div>
          </div>

          {/* Scrollable body */}
          <div
            className={[
              "flex-1 min-h-0 overflow-y-auto overscroll-contain",
              safeX,
              "py-4 [-webkit-overflow-scrolling:touch]",
            ].join(" ")}
          >
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Eqpt #
                </label>
                <input
                  ref={eqptInputRef}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={eqptNo}
                  onChange={(e) => setEqptNo(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Category
                </label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Make
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Model
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Model #
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  License
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Serial #
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  VIN
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={vin}
                  onChange={(e) => setVin(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Engine tier
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={engineTier}
                  onChange={(e) => setEngineTier(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  EIN / PERP
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={ein}
                  onChange={(e) => setEin(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Purchase date (YYYY-MM-DD)
                </label>
                <input
                  type="date"
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Purchase price
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Insured amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={insuredAmount}
                  onChange={(e) => setInsuredAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Purchased from
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={purchasedFrom}
                  onChange={(e) => setPurchasedFrom(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Teletrac
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={teletrac}
                  onChange={(e) => setTeletrac(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Dashcams
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={dashcams}
                  onChange={(e) => setDashcams(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Crew
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={crew}
                  onChange={(e) => setCrew(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Location
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Notes
                </label>
                <textarea
                  className="min-h-[80px] w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {err && (
              <div className="mt-3 whitespace-pre-line text-sm text-red-600">
                {err}
              </div>
            )}

            <div className="h-2" />
          </div>

          {/* Footer */}
          <div
            className={[
              "sticky bottom-0 z-10 bg-white border-t",
              safeX,
              "pt-4 pb-[calc(env(safe-area-inset-bottom)+12px)]",
            ].join(" ")}
          >
            <div className="flex items-center justify-end gap-2">
              <button
                className="rounded-md border px-3 py-2 text-sm hover:bg-gray-50"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                className={`rounded-md px-4 py-2 text-sm text-white ${
                  canSubmit
                    ? "bg-[#0a2a5e] hover:opacity-90"
                    : "cursor-not-allowed bg-gray-400"
                }`}
                onClick={handleSave}
                disabled={!canSubmit}
              >
                {loading ? "Saving.." : "Add"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
