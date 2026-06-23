// pages/assignment/AssignmentHeader.tsx
import React from "react";

export function AssignmentHeader(props: {
  title: string;

  searchText: string;
  searchPlaceholder: string;
  onSearchChange: (v: string) => void;
  onClearSearch: () => void;
  projectSearchText: string;
  onProjectSearchChange: (v: string) => void;
  onClearProjectSearch: () => void;

  isSearching: boolean;
  selectedAvailableId: string | null;

  importingExcel: boolean;
  onImportClick: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;

  onAddProject: () => void;
  onToggleLogs: () => void;
  onLogout: () => void;
}) {
  const {
    title,
    searchText,
    searchPlaceholder,
    onSearchChange,
    onClearSearch,
    projectSearchText,
    onProjectSearchChange,
    onClearProjectSearch,
    isSearching,
    selectedAvailableId,
    importingExcel,
    onImportClick,
    fileInputRef,
    onFileChange,
    onAddProject,
    onToggleLogs,
    onLogout,
  } = props;

  return (
    <div className="flex items-center justify-between mb-2 flex-shrink-0 gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <h2 className="text-sm md:text-base font-semibold truncate">{title}</h2>

        {/* Search */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-[220px] md:w-[280px] rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs md:text-sm outline-none focus:ring focus:ring-blue-200"
            />
            {searchText.trim().length > 0 && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="Clear search"
                aria-label="Clear search"
              >
                x
              </button>
            )}
          </div>

          {isSearching && (
            <span className="text-[11px] text-slate-500">
              {selectedAvailableId
                ? "Selected item -> projects narrowed"
                : "Filtering available + projects"}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="relative">
          <input
            value={projectSearchText}
            onChange={(e) => onProjectSearchChange(e.target.value)}
            placeholder="Search project..."
            className="w-[220px] md:w-[260px] rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs md:text-sm outline-none focus:ring focus:ring-blue-200"
          />
          {projectSearchText.trim().length > 0 && (
            <button
              type="button"
              onClick={onClearProjectSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Clear project search"
              aria-label="Clear project search"
            >
              x
            </button>
          )}
        </div>

        {/* Import */}
        <button
          type="button"
          disabled={importingExcel}
          onClick={onImportClick}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#0a2a5e] text-white text-xs md:text-sm font-semibold hover:opacity-90 ${
            importingExcel ? "opacity-60 cursor-not-allowed" : ""
          }`}
          title="Import Assignment Excel"
        >
          {importingExcel ? "Importing..." : "Import Assignment Excel"}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={onFileChange}
        />

        {/* Create project */}
        <button
          type="button"
          onClick={onAddProject}
          className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#0a2a5e] text-white text-lg leading-none hover:opacity-90"
          title="Create new project"
        >
          +
        </button>

        <button
          className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90"
          onClick={onToggleLogs}
        >
          Change logs
        </button>

        <button
          className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90"
          onClick={onLogout}
        >
          Log out
        </button>
      </div>
    </div>
  );
}
