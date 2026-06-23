import React from "react";
import {
  AppDialog,
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";

type SimpleItem = { id: string; name: string };

type Props = {
  open: boolean;
  title: string;
  subtitle: string;
  query: string;
  setQuery: (v: string) => void;
  loading: boolean;
  error: string | null;
  results: SimpleItem[];
  selectedId: string;
  setSelectedId: (v: string) => void;
  onSearch: () => void;
  onClose: () => void;
  onAdd: () => void;
  addDisabled?: boolean;
};

export function AddToVacAssignmentsModal({
  open,
  title,
  subtitle,
  query,
  setQuery,
  loading,
  error,
  results,
  selectedId,
  setSelectedId,
  onSearch,
  onClose,
  onAdd,
  addDisabled,
}: Props) {
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      widthClassName="max-w-[520px]"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border bg-white px-3 py-2 text-sm hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onAdd}
            disabled={addDisabled}
            className="rounded-md bg-[#0a2a5e] px-3 py-2 text-sm text-white disabled:opacity-60"
          >
            Add
          </button>
        </div>
      }
    >
      <div>
        <div className="flex items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="flex-1 rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
          />
          <button
            type="button"
            onClick={onSearch}
            disabled={loading}
            className="rounded-md bg-[#0a2a5e] px-3 py-2 text-sm text-white disabled:opacity-60"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </div>

        {error ? (
          <StatusBanner tone="error" className="mt-2 mb-0 text-xs">
            {error}
          </StatusBanner>
        ) : null}

        <div className="mt-3">
          <label className="text-xs text-slate-600">Select one:</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
          >
            <option value="">
              {loading ? "Loading..." : results.length === 0 ? "No results" : "Choose..."}
            </option>
            {results.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        {!loading && !error && results.length === 0 ? (
          <div className="mt-3">
            <StateBlock
              title="No matching results"
              detail="Try a broader search or switch the assignment mode."
            />
          </div>
        ) : null}
      </div>
    </AppDialog>
  );
}
