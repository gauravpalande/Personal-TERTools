import { useEffect, useRef, useState } from "react";
import type { AvailableMode } from "../../assignment/types";

type EditableSection = {
  id?: string | null;
  name: string;
  itemCount: number;
};

type EditInventorySectionModalProps = {
  open: boolean;
  mode: AvailableMode;
  section: EditableSection | null;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
};

function getSectionLabel(mode: AvailableMode): string {
  if (mode === "employees") return "Employee Section";
  if (mode === "inventory") return "Equipment Section";
  return "Material Section";
}

export function EditInventorySectionModal({
  open,
  mode,
  section,
  onClose,
  onSave,
  onDelete,
}: EditInventorySectionModalProps) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(section?.name ?? "");
    setSaving(false);
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [open, section]);

  if (!open || !section) return null;

  const trimmedName = name.trim();
  const canSave = !!trimmedName && trimmedName !== section.name && !saving;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(trimmedName);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Failed to save section.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Failed to delete section.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div className="absolute inset-0" onClick={() => !saving && onClose()} />
      <div className="flex h-[100dvh] w-full items-stretch justify-center p-0 sm:items-center sm:p-4">
        <div
          className="relative z-10 flex h-[100dvh] max-h-[100dvh] w-full max-w-md flex-col overflow-hidden rounded-none border bg-white shadow-xl sm:h-auto sm:max-h-[calc(100dvh-32px)] sm:rounded-xl"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
            <div className="flex items-center justify-between">
              <div className="text-lg font-semibold">
                Edit {getSectionLabel(mode)}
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
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Name
            </label>
            <input
              ref={inputRef}
              className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {error && (
              <div className="mt-3 whitespace-pre-line text-sm text-red-600">
                {error}
              </div>
            )}
          </div>

          <div className="border-t px-5 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-4">
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="mr-auto rounded-md border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={saving}
                onClick={handleDelete}
              >
                Delete
              </button>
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
                {saving ? "Saving.." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
