import { EllipsisHorizontalIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
type ProjectActionsMenuProps = {
  onArchiveProject?: () => void;
  onDeleteProject?: () => void;
  disabled?: boolean;
  canDeleteProject?: boolean;
};

export function ProjectActionsMenu({
  onArchiveProject,
  onDeleteProject,
  disabled = false,
  canDeleteProject = true,
}: ProjectActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      const wrap = wrapRef.current;
      if (!wrap || wrap.contains(event.target as Node)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const hasActions = !!onArchiveProject || !!onDeleteProject;
  if (!hasActions) return null;

  function handleMenuButtonClick(event: ReactMouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (disabled) return;
    setOpen((current) => !current);
  }

  function handleArchiveClick() {
    setOpen(false);
    onArchiveProject?.();
  }

  function handleDeleteClick() {
    if (!canDeleteProject) return;
    setOpen(false);
    onDeleteProject?.();
  }

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Project actions"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={handleMenuButtonClick}
        className={[
          "inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition",
          "hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/60 focus:ring-offset-1 focus:ring-offset-transparent",
          "disabled:cursor-not-allowed disabled:opacity-50",
        ].join(" ")}
      >
        <EllipsisHorizontalIcon className="h-5 w-5" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Project actions"
          className="absolute right-0 top-full z-50 mt-2 min-w-[132px] rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        >
          {onArchiveProject ? (
            <button
              type="button"
              role="menuitem"
              disabled={disabled}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={(event) => {
                event.stopPropagation();
                handleArchiveClick();
              }}
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" />
                  <path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
                  <path d="M12 11v5" />
                  <path d="M9.5 13.5 12 16l2.5-2.5" />
                </svg>
              </span>
              <span>Archive</span>
            </button>
          ) : null}

          {onDeleteProject ? (
            <button
              type="button"
              role="menuitem"
              disabled={disabled || !canDeleteProject}
              title={canDeleteProject ? "Delete project" : "Admins only"}
              className={[
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                canDeleteProject
                  ? "text-red-700 hover:bg-red-50"
                  : "text-slate-400",
                "disabled:cursor-not-allowed disabled:opacity-50",
              ].join(" ")}
              onClick={(event) => {
                event.stopPropagation();
                handleDeleteClick();
              }}
            >
              <span
                className={[
                  "inline-flex h-8 w-8 items-center justify-center rounded-full border",
                  canDeleteProject
                    ? "border-red-200 bg-red-50 text-red-600"
                    : "border-slate-200 bg-slate-100 text-slate-400",
                ].join(" ")}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4.75A1.75 1.75 0 0 1 9.75 3h4.5A1.75 1.75 0 0 1 16 4.75V6" />
                  <path d="M19 6l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 10.5v5" />
                  <path d="M14 10.5v5" />
                </svg>
              </span>
              <span>{canDeleteProject ? "Delete" : "Delete (Admins only)"}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
