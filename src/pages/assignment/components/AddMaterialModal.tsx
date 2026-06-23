import { useEffect, useRef, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { AssignmentInventorySection, MaterialItem } from "../types";

type AddMaterialModalProps = {
  open: boolean;
  sections: AssignmentInventorySection[];
  defaultSectionId?: string | null;
  material?: MaterialItem | null;
  onClose: () => void;
  onCreated: (material: MaterialItem) => void;
  onUpdated?: (material: MaterialItem) => void;
  onDeleted?: (materialId: string) => void;
};

export function AddMaterialModal({
  open,
  sections,
  defaultSectionId = null,
  material = null,
  onClose,
  onCreated,
  onUpdated,
  onDeleted,
}: AddMaterialModalProps) {
  const [sectionId, setSectionId] = useState(defaultSectionId ?? "");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSectionId(material?.section_id ?? defaultSectionId ?? "");
    setName(material?.name ?? "");
    setUnit(material?.unit ?? "");
    setQuantity(String(material?.quantity_on_hand ?? 0));
    setNotes(material?.notes ?? "");
    setError(null);
    setSaving(false);
    setTimeout(() => nameRef.current?.focus(), 0);
  }, [open, defaultSectionId, material]);

  if (!open) return null;

  const canSave = !!name.trim() && !!sectionId && !saving;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);

    const payload = {
      section_id: sectionId,
      name: name.trim(),
      unit: unit.trim() || null,
      notes: notes.trim() || null,
      is_available: true,
      quantity_on_hand: Math.max(0, Math.floor(Number(quantity) || 0)),
    };

    const query = material
      ? supabase
          .from("assignment_materials")
          .update(payload)
          .eq("id", material.id)
      : supabase.from("assignment_materials").insert(payload);

    const { data, error: saveError } = await query
      .select("id, section_id, name, unit, notes, is_available, quantity_on_hand")
      .single();

    setSaving(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    if (material) onUpdated?.(data as MaterialItem);
    else onCreated(data as MaterialItem);
    onClose();
  }

  async function handleDelete() {
    if (!material || saving) return;
    setSaving(true);
    setError(null);
    const { error: deleteError } = await supabase
      .from("assignment_materials")
      .delete()
      .eq("id", material.id);
    setSaving(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    onDeleted?.(material.id);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div className="absolute inset-0" onClick={() => !saving && onClose()} />
      <div className="flex h-[100dvh] w-full items-stretch justify-center p-0 sm:items-center sm:p-4">
        <div
          className="relative z-10 flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-none border bg-white shadow-xl sm:h-auto sm:max-h-[calc(100dvh-32px)] sm:rounded-xl"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
            <div className="flex items-center justify-between">
              <div className="text-lg font-semibold">
                {material ? "Edit Material" : "Add Material"}
              </div>
              <button
                type="button"
                className="text-xs text-slate-500 hover:text-slate-700"
                onClick={() => !saving && onClose()}
              >
                Close
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div className="space-y-4 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Section
                </label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                >
                  <option value="">Select section...</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Name
                </label>
                <input
                  ref={nameRef}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Unit
                </label>
                <input
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Count
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Notes
                </label>
                <textarea
                  className="min-h-[88px] w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="mt-3 whitespace-pre-line text-sm text-red-600">
                {error}
              </div>
            )}
          </div>

          <div className="border-t px-5 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-4">
            <div className="flex justify-end gap-2">
              {material && (
                <button
                  type="button"
                  className="mr-auto rounded-md border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                  disabled={saving}
                  onClick={handleDelete}
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                className="rounded-md border px-3 py-2 text-sm hover:bg-gray-50"
                disabled={saving}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`rounded-md px-4 py-2 text-sm text-white ${
                  canSave
                    ? "bg-[#0a2a5e] hover:opacity-90"
                    : "cursor-not-allowed bg-gray-400"
                }`}
                disabled={!canSave}
                onClick={handleSave}
              >
                {saving ? "Saving.." : material ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
