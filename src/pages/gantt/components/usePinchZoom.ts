import { useEffect, useRef } from "react";

type PinchHandlers = {
  onPinch: (delta: number, center: { clientX: number; clientY: number }) => void;
};

export function usePinchZoom(
  ref: React.RefObject<HTMLElement>,
  handlers: PinchHandlers,
) {
  const lastDist = useRef<number | null>(null);
  const handlersRef = useRef<PinchHandlers>(handlers);

  // keep latest handlers without re-binding listeners
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    function getDist(t0: Touch, t1: Touch) {
      const dx = t0.clientX - t1.clientX;
      const dy = t0.clientY - t1.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function getCenter(t0: Touch, t1: Touch) {
      return {
        clientX: (t0.clientX + t1.clientX) / 2,
        clientY: (t0.clientY + t1.clientY) / 2,
      };
    }

    function onTouchMove(e: TouchEvent) {
      if (e.touches.length !== 2) {
        lastDist.current = null;
        return;
      }

      // OK: only block native behavior while pinching
      e.preventDefault();

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      if (!t0 || !t1) return;

      const d = getDist(t0, t1);
      const center = getCenter(t0, t1);

      if (lastDist.current == null) {
        lastDist.current = d;
        return;
      }

      const delta = d - lastDist.current;
      lastDist.current = d;

      handlersRef.current.onPinch(delta, center);
    }

    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, [ref]);
}
