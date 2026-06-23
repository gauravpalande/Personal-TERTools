import React, { useEffect, useRef } from "react";

type PavingAutoGrowTextareaProps = {
  value: string;
  placeholder?: string;
  className?: string;
  minRows?: number;
  onBlur?: (value: string) => void;
  onChange: (value: string) => void;
  onMouseDown?: (e: React.SyntheticEvent) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPointerDown?: (e: React.SyntheticEvent) => void;
  onTouchStart?: (e: React.SyntheticEvent) => void;
};

/**
 * Auto-growing textarea used inside draggable paving job cards.
 */
export function PavingAutoGrowTextarea({
  value,
  placeholder,
  className,
  minRows = 2,
  onBlur,
  onChange,
  onMouseDown,
  onKeyDown,
  onPointerDown,
  onTouchStart,
}: PavingAutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    resize();
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      placeholder={placeholder}
      className={className}
      style={{ overflow: "hidden" }}
      onChange={(e) => {
        onChange(e.target.value);
        requestAnimationFrame(resize);
      }}
      onBlur={(e) => {
        resize();
        onBlur?.(e.target.value);
      }}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      onTouchStart={onTouchStart}
    />
  );
}
