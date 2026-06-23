import React, { useEffect, useId, useRef } from "react";
import clsx from "clsx";

type PageToolbarProps = {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
};

export function PageToolbar({
  title,
  subtitle,
  actions,
}: PageToolbarProps) {
  return (
    <div className="mb-3 flex flex-shrink-0 items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {subtitle ? (
          <div className="text-xs text-slate-600 sm:text-sm">{subtitle}</div>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

type StatusBannerProps = {
  tone?: "error" | "warning" | "info";
  children: React.ReactNode;
  className?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function StatusBanner({
  tone = "info",
  children,
  className,
  actionLabel,
  onAction,
}: StatusBannerProps) {
  const toneClasses =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : tone === "warning"
        ? "border-yellow-200 bg-yellow-50 text-yellow-800"
        : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx(
        "mb-2 flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm",
        toneClasses,
        className,
      )}
    >
      <div className="min-w-0">{children}</div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="shrink-0 rounded-md border border-current/20 bg-white/70 px-2.5 py-1 text-xs font-semibold hover:bg-white"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

type StateBlockProps = {
  title: string;
  detail?: string;
  tone?: "neutral" | "error" | "loading";
  actionLabel?: string;
  onAction?: () => void;
};

export function StateBlock({
  title,
  detail,
  tone = "neutral",
  actionLabel,
  onAction,
}: StateBlockProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx(
        "rounded-xl border px-4 py-5 text-sm",
        tone === "error"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-slate-200 bg-white text-slate-700",
      )}
    >
      {tone === "loading" ? (
        <div className="space-y-3">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-64 max-w-full animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-52 max-w-full animate-pulse rounded bg-slate-100" />
        </div>
      ) : (
        <div className="font-medium">{title}</div>
      )}
      {tone !== "loading" && detail ? (
        <div className="mt-1 text-xs text-inherit/80">{detail}</div>
      ) : null}
      {actionLabel && onAction ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={onAction}
            className="rounded-md border bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            {actionLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}

type DataTableShellProps = {
  children: React.ReactNode;
  className?: string;
};

export function DataTableShell({ children, className }: DataTableShellProps) {
  return (
    <div className={clsx("overflow-hidden rounded-xl border bg-white", className)}>
      {children}
    </div>
  );
}

type AppDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClassName?: string;
  overlayClassName?: string;
  bodyClassName?: string;
  closeOnEscape?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
};

export function AppDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClassName = "max-w-lg",
  overlayClassName,
  bodyClassName,
  closeOnEscape = true,
  initialFocusRef,
}: AppDialogProps) {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousActive = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const focusTarget =
      initialFocusRef?.current ??
      (dialogRef.current?.querySelector<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      ) ??
        dialogRef.current);

    window.requestAnimationFrame(() => {
      focusTarget?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (!closeOnEscape) return;
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus?.();
    };
  }, [closeOnEscape, initialFocusRef, onClose, open]);

  if (!open) return null;

  return (
    <div
      className={clsx(
        "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4",
        overlayClassName,
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={clsx(
          "flex max-h-[calc(100dvh-16px)] w-full flex-col overflow-hidden rounded-lg bg-white shadow-lg sm:max-h-[calc(100dvh-32px)]",
          widthClassName,
        )}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
      >
        <div className="border-b px-4 py-3 sm:px-6 sm:py-4">
          <div id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </div>
          {subtitle ? (
            <div id={subtitleId} className="mt-1 text-sm text-slate-600">
              {subtitle}
            </div>
          ) : null}
        </div>
        <div
          className={clsx(
            "min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6",
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer ? (
          <div className="border-t px-4 py-3 sm:px-6">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: "danger" | "primary";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmTone = "danger",
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AppDialog
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      title={title}
      widthClassName="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={clsx(
              "rounded-md px-3 py-2 text-sm font-semibold text-white disabled:opacity-60",
              confirmTone === "danger"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#0a2a5e] hover:opacity-90",
            )}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="text-sm text-slate-700 whitespace-pre-line">{message}</div>
    </AppDialog>
  );
}
