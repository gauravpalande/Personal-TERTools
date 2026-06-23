import type { FC, MouseEventHandler } from "react";

type ArchiveIconButtonProps = {
  onClick: MouseEventHandler<HTMLButtonElement>;
  ariaLabel?: string;
  disabled?: boolean;
  mode?: "archive" | "restore";
};

function ArchiveGlyph({ mode }: { mode: "archive" | "restore" }) {
  if (mode === "restore") {
    return (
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
        <path d="M15 16l3-3-3-3" />
        <path d="M18 13H11a3 3 0 0 0-3 3" />
      </svg>
    );
  }

  return (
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
  );
}

export const ArchiveIconButton: FC<ArchiveIconButtonProps> = ({
  onClick,
  ariaLabel = "Archive",
  disabled = false,
  mode = "archive",
}) => {
  const toneClass =
    mode === "restore"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 focus:ring-emerald-400"
      : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 focus:ring-amber-400";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={[
        "inline-flex h-8 w-8 items-center justify-center rounded-full border transition",
        "focus:outline-none focus:ring-2 focus:ring-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        toneClass,
      ].join(" ")}
    >
      <ArchiveGlyph mode={mode} />
    </button>
  );
};
