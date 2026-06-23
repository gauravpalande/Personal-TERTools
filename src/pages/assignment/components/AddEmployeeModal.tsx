import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { Employee as EmployeeT } from "./Column";
import type { RoleCode } from "./EditEmployeeModal";

export type NewEmployee = {
  id: string;
  full_name: string;
  role: EmployeeT["role"];
  designation?: string | null;
  phone?: string | null;
  color_hex?: string | null;
};

type AddEmployeeModalProps = {
  open: boolean;
  defaultRole?: RoleCode | null;
  onClose: () => void;
  onCreated: (emp: NewEmployee) => void;
};

// ----- color helpers (same "pleasant" generator used in VacSchedule) -----
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
function rgbToHex(r: number, g: number, b: number) {
  const to = (x: number) => x.toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
function randomPleasantHex() {
  const h = Math.floor(Math.random() * 360);
  const s = 70 + Math.random() * 20; // 70-90
  const l = 42 + Math.random() * 18; // 42-60

  const sat = s / 100;
  const lig = l / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lig - c / 2;

  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);

  return rgbToHex(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
}

export function AddEmployeeModal({
  open,
  defaultRole = "",
  onClose,
  onCreated,
}: AddEmployeeModalProps) {
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<RoleCode>(defaultRole || "");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Keep role in sync when modal opened via different "+" header
  useEffect(() => {
    if (open) {
      setRole(defaultRole || "");
      setErr(null);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultRole]);

  const canSubmit = useMemo(
    () => fullName.trim().length > 0 && !!role && !loading,
    [fullName, role, loading],
  );

  if (!open) return null;

  async function handleSave() {
    if (!canSubmit) return;
    setLoading(true);
    setErr(null);

    try {
      const payload = {
        full_name: fullName.trim(),
        role: role,
        primary_role: role,
        phone: phone.trim() || null,
        color_hex: randomPleasantHex(),
      } as const;

      const { data, error } = await supabase
        .from("employees")
        .insert(payload)
        .select("*")
        .single();

      if (error) throw error;
      if (!data) throw new Error("No row returned after insert.");

      const created: NewEmployee = {
        id: data.id,
        full_name: data.full_name ?? payload.full_name,
        role: (data.role ?? payload.role) as EmployeeT["role"],
        designation: (data.primary_role ?? data.role ?? payload.role) as
          | string
          | null,
        phone: (data.phone ?? payload.phone ?? null) as string | null,
        color_hex: (data.color_hex ?? payload.color_hex ?? null) as
          | string
          | null,
      };

      onCreated(created);
      onClose();

      setFullName("");
      setPhone("");
      setRole(defaultRole || "");
    } catch (e: any) {
      const msg = e?.message ?? "Failed to create employee";
      setErr(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/40">
      <div className="absolute inset-0" onClick={() => !loading && onClose()} />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative z-10 w-full max-w-sm rounded-xl border bg-white shadow-xl",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white border-b px-4 py-3">
            <div className="text-lg font-semibold">Add Employee</div>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 [-webkit-overflow-scrolling:touch]">
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Role <span className="text-red-600">*</span>
                </label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleCode)}
                >
                  <option value="">Select role</option>
                  <option value="PS">PS</option>
                  <option value="FM">FM</option>
                  <option value="OP">OP</option>
                  <option value="PL">PL</option>
                  <option value="LAB">LAB</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Phone</label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. (555) 123-4567"
                />
              </div>

              {err && (
                <div className="whitespace-pre-line text-sm text-red-600">
                  {err}
                </div>
              )}

              <div className="h-2" />
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 z-10 bg-white border-t px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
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
                {loading ? "Saving..." : "Add"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
