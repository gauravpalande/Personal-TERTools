// components/ChangeLogsDrawer.tsx
import React, { useEffect, useMemo, useState } from "react";

/**
 * Backward-compatible ChangeLogsDrawer:
 * - Supports the existing/legacy props used by PavingSchedulePage:
 *    <ChangeLogsDrawer open logs filterControl onClose title />
 * - Also supports the newer props shape:
 *    <ChangeLogsDrawer isOpen items projectOptions ... />
 *
 * OK: BUILD FIX:
 * Some hooks create ChangeLogItem objects with `at` (not `created_at`).
 * So ChangeLogItem now includes `at?: string | null` (and `actor?: string | null`)
 * to avoid TS errors without changing runtime behavior.
 *
 * OK: NEW:
 * Pretty rendering for paving COLOR_CHANGE:
 * - Shows "Color changed" and formats "#old -> #new"
 * - Adds tiny color swatches for clarity
 */

// -----------------------------
// Types
// -----------------------------
export type ChangeLogItem = {
  id: string;

  // Common timestamps (some callers use `at`, others use `created_at`)
  at?: string | null;
  created_at?: string | null;

  // Common actor fields (some callers use `actor`, others use `actor_email`)
  actor?: string | null;
  actor_email?: string | null;

  // Paving/Project-related
  project_id?: string | null;
  project_name?: string | null;
  project_code?: string | null;

  // Log content
  title?: string | null;
  message?: string | null;
  subtitle?: string | null; // used by unified logs
  action?: string | null;
};

type ProjectOption = { id: string; label: string };

// Legacy (current app) props shape
type LegacyProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  logs: any[];
  filterControl?: React.ReactNode;
};

// New/extended props shape
type NewProps = {
  isOpen: boolean;
  onClose: () => void;

  title?: string;
  items: ChangeLogItem[];
  loading?: boolean;

  projectOptions?: ProjectOption[];
  onProjectChange?: (projectId: string | null) => void;
  selectedProjectId?: string | null;
  defaultProjectId?: string | null;
};

type Props = LegacyProps | NewProps;

const ALL_VALUE = "__ALL__";

// -----------------------------
// Helpers
// -----------------------------
function safeStr(v: any) {
  return v == null ? "" : String(v);
}

function formatDateTime(v?: string | null) {
  if (!v) return "";
  const d = new Date(v);
  if (!Number.isFinite(d.getTime())) return safeStr(v);
  return d.toLocaleString();
}

function normalizeSelectedId(v: string | null | undefined): string | null {
  if (!v) return null;
  return v === ALL_VALUE ? null : v;
}

function isNewProps(p: Props): p is NewProps {
  return (p as any).isOpen !== undefined;
}

function getWhen(item: any): string | null {
  // supports both styles + a few fallbacks
  return (
    item?.created_at ??
    item?.at ??
    item?.timestamp ??
    item?.time ??
    item?.date ??
    null
  );
}

function getActor(item: any): string {
  return safeStr(item?.actor_email ?? item?.actor ?? item?.user ?? "");
}

function getHeadline(item: any): string {
  // Supports PavingLogEntry: jobTitle
  // Supports unified logs: title
  // Supports older: project_name / project_code
  const h =
    item?.jobTitle ??
    item?.title ??
    item?.project_name ??
    item?.projectName ??
    item?.project_code ??
    "Log entry";
  return safeStr(h) || "Log entry";
}

function normalizeHex6(v: any): string {
  const raw = safeStr(v).trim();
  if (!raw) return "";
  const s = raw.startsWith("#") ? raw : `#${raw}`;
  const m = /^#([0-9a-f]{6})$/i.exec(s);
  return m ? `#${m[1].toLowerCase()}` : "";
}

function isColorChange(item: any): boolean {
  const action = safeStr(item?.action ?? "").toUpperCase();
  return action === "COLOR_CHANGE";
}

function getColorChangeDetail(item: any): {
  label: string;
  fromHex: string;
  toHex: string;
} | null {
  const fromV = item?.fromValue ?? item?.from_value ?? null;
  const toV = item?.toValue ?? item?.to_value ?? null;
  const fromHex = normalizeHex6(fromV);
  const toHex = normalizeHex6(toV);
  if (!fromHex && !toHex) return null;
  return {
    label: "Color changed",
    fromHex: fromHex || "-",
    toHex: toHex || "-",
  };
}

function getDetail(item: any): string {
  // Prefer explicit subtitle/message
  const subtitle = safeStr(item?.subtitle ?? "");
  if (subtitle) return subtitle;

  // OK: Special-case COLOR_CHANGE to be pretty
  if (isColorChange(item)) {
    const cc = getColorChangeDetail(item);
    if (cc) return `${cc.label} | ${cc.fromHex} -> ${cc.toHex}`;
  }

  // PavingLogEntry has: action, fromValue, toValue
  const action = safeStr(item?.action ?? "");
  const fromV = item?.fromValue ?? item?.from_value ?? null;
  const toV = item?.toValue ?? item?.to_value ?? null;

  if (fromV != null || toV != null) {
    const left = safeStr(fromV || "-");
    const right = safeStr(toV || "-");
    if (action) return `${action} | ${left} -> ${right}`;
    return `${left} -> ${right}`;
  }

  // Fallback for ChangeLogItem-style: message or action
  const msg = safeStr(item?.message ?? "");
  if (msg) return msg;
  return action ? action : "";
}

// Small color swatch (only for valid hex)
function ColorSwatch({ hex }: { hex: string }) {
  const n = normalizeHex6(hex);
  if (!n) return null;
  return (
    <span
      className="inline-block h-3 w-3 rounded-sm border align-[-2px]"
      style={{ backgroundColor: n }}
      aria-label={`Color ${n}`}
      title={n}
    />
  );
}

// -----------------------------
// Component
// -----------------------------
export default function ChangeLogsDrawer(props: Props) {
  const legacy = !isNewProps(props);

  const isOpen = legacy ? props.open : props.isOpen;
  const onClose = props.onClose;
  const title = props.title ?? "Change logs";

  const loading = legacy ? false : (props.loading ?? false);

  // Items source:
  const itemsRaw: any[] = legacy ? (props.logs ?? []) : (props.items ?? []);

  // If legacy and caller passed a custom filter UI, we simply render it
  // and do NOT apply any internal filtering.
  const legacyFilterControl = legacy ? props.filterControl : null;

  // New props project filter (optional)
  const projectOptions = !legacy ? props.projectOptions : undefined;
  const onProjectChange = !legacy ? props.onProjectChange : undefined;
  const selectedProjectId = !legacy ? props.selectedProjectId : undefined;
  const defaultProjectId = !legacy ? (props.defaultProjectId ?? null) : null;

  const hasProjects =
    !legacy && Array.isArray(projectOptions) && projectOptions.length > 0;

  const effectiveProjectOptions: ProjectOption[] = useMemo(() => {
    if (!hasProjects) return [];
    return [
      { id: ALL_VALUE, label: "All projects" },
      ...(projectOptions ?? []),
    ];
  }, [hasProjects, projectOptions]);

  const isProjectFilterEnabled = effectiveProjectOptions.length > 0;

  // Uncontrolled selection state (only used when selectedProjectId prop is not provided)
  const [internalProjectId, setInternalProjectId] = useState<string | null>(
    () => {
      // Default to "All" unless caller provided a default
      return (defaultProjectId ?? ALL_VALUE) as any;
    },
  );

  useEffect(() => {
    if (legacy) return; // legacy path: parent manages filter
    if (!isProjectFilterEnabled) return;

    // If controlled, do nothing
    if (selectedProjectId !== undefined) return;

    const optionIds = new Set(effectiveProjectOptions.map((p) => p.id));

    // If current internal selection is valid, keep it
    if (internalProjectId && optionIds.has(internalProjectId)) return;

    // Prefer defaultProjectId if valid
    if (defaultProjectId && optionIds.has(defaultProjectId)) {
      setInternalProjectId(defaultProjectId);
      return;
    }

    // Otherwise default to All
    setInternalProjectId(ALL_VALUE);
  }, [
    legacy,
    isProjectFilterEnabled,
    effectiveProjectOptions,
    selectedProjectId,
    defaultProjectId,
    internalProjectId,
  ]);

  const rawSelected =
    selectedProjectId !== undefined ? selectedProjectId : internalProjectId;

  const effectiveProjectId = normalizeSelectedId(rawSelected);

  const filteredItems = useMemo(() => {
    // Legacy: caller already filtered via filterControl + passing logs
    if (legacy) return itemsRaw;

    if (!isProjectFilterEnabled) return itemsRaw;
    if (!effectiveProjectId) return itemsRaw; // null => All

    // Filter by project_id (recommended)
    const byProjectId = itemsRaw.filter(
      (it) => safeStr((it as any).project_id) === safeStr(effectiveProjectId),
    );
    if (byProjectId.length > 0) return byProjectId;

    // Fallback: filter by project_code
    const byProjectCode = itemsRaw.filter(
      (it) => safeStr((it as any).project_code) === safeStr(effectiveProjectId),
    );
    if (byProjectCode.length > 0) return byProjectCode;

    return [];
  }, [legacy, itemsRaw, isProjectFilterEnabled, effectiveProjectId]);

  function handleProjectSelect(nextId: string) {
    const normalized = normalizeSelectedId(nextId);

    if (selectedProjectId === undefined) {
      setInternalProjectId(nextId);
    }

    onProjectChange?.(normalized);
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* drawer */}
      <div className="relative h-full w-full max-w-[520px] bg-white shadow-xl flex flex-col">
        {/* header */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="font-semibold text-lg">{title}</div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm underline underline-offset-2"
          >
            Close
          </button>
        </div>

        {/* filter row */}
        {legacyFilterControl ? (
          <div className="px-4 py-3 border-b">
            <div className="flex items-center gap-2 text-sm text-gray-700">
              {legacyFilterControl}
            </div>
          </div>
        ) : isProjectFilterEnabled ? (
          <div className="px-4 py-3 border-b">
            <label className="block text-sm text-gray-600 mb-1">Project:</label>
            <select
              className="w-full border rounded-md px-3 py-2"
              value={(rawSelected ?? ALL_VALUE) as any}
              onChange={(e) => handleProjectSelect(e.target.value)}
            >
              {effectiveProjectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {/* body */}
        <div className="flex-1 overflow-auto px-4 py-3">
          {loading ? (
            <div className="text-sm text-gray-600">Loading...</div>
          ) : filteredItems.length === 0 ? (
            <div className="text-sm text-gray-600">
              No logs found
              {legacyFilterControl || isProjectFilterEnabled
                ? " for this filter."
                : "."}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((it: any) => {
                const headline = getHeadline(it);
                const when = getWhen(it);
                const actor = getActor(it);

                const isCC = isColorChange(it);
                const cc = isCC ? getColorChangeDetail(it) : null;

                // Default detail string (still used for non-color-change)
                const detail = !isCC ? getDetail(it) : "";

                return (
                  <div
                    key={safeStr(it?.id)}
                    className="border rounded-lg p-3 bg-white"
                  >
                    <div className="font-medium">{headline}</div>

                    {/* OK: Pretty COLOR_CHANGE */}
                    {isCC && cc ? (
                      <div className="text-sm text-gray-700 mt-1">
                        <div className="font-medium">{cc.label}</div>
                        <div className="mt-1 flex items-center gap-2">
                          <ColorSwatch hex={cc.fromHex} />
                          <span className="font-mono text-xs">
                            {cc.fromHex}
                          </span>
                          <span className="text-xs text-gray-500">{"->"}</span>
                          <ColorSwatch hex={cc.toHex} />
                          <span className="font-mono text-xs">{cc.toHex}</span>
                        </div>
                      </div>
                    ) : detail ? (
                      <div className="text-sm text-gray-700 mt-1 whitespace-pre-wrap">
                        {detail}
                      </div>
                    ) : null}

                    <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                      <span>{formatDateTime(when)}</span>
                      <span>{actor}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="h-3" />
      </div>
    </div>
  );
}
