// hooks/useResizableLeftPane.ts
import { useEffect, useRef, useState } from 'react'

const DEFAULT_LEFT_PANE_WIDTH = 320

type UseResizableLeftPaneOptions = {
  storageKey: string
  minWidth: number
  maxWidth: number
  initialWidth?: number
}

type ResizeState = {
  startX: number
  startWidth: number
} | null

export function useResizableLeftPane({
  storageKey,
  minWidth,
  maxWidth,
  initialWidth = DEFAULT_LEFT_PANE_WIDTH,
}: UseResizableLeftPaneOptions) {
  const [leftPaneWidth, setLeftPaneWidth] = useState<number>(initialWidth)
  const resizeStateRef = useRef<ResizeState>(null)

  // Restore from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (!raw) return
      const parsed = Number(raw)
      if (!Number.isNaN(parsed)) {
        setLeftPaneWidth(
          Math.min(maxWidth, Math.max(minWidth, parsed)),
        )
      }
    } catch {
      // ignore
    }
  }, [storageKey, minWidth, maxWidth])

  // Persist when it changes
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, String(leftPaneWidth))
    } catch {
      // ignore
    }
  }, [storageKey, leftPaneWidth])

  const handleResizeMouseMove = (e: MouseEvent) => {
    const state = resizeStateRef.current
    if (!state) return

    const delta = e.clientX - state.startX
    let next = state.startWidth + delta

    if (next < minWidth) next = minWidth
    if (next > maxWidth) next = maxWidth

    setLeftPaneWidth(next)
  }

  const handleResizeMouseUp = () => {
    resizeStateRef.current = null
    window.removeEventListener('mousemove', handleResizeMouseMove)
    window.removeEventListener('mouseup', handleResizeMouseUp)
  }

  const handleResizeMouseDown = (e: { clientX: number }) => {
    resizeStateRef.current = {
      startX: e.clientX,
      startWidth: leftPaneWidth,
    }
    window.addEventListener('mousemove', handleResizeMouseMove)
    window.addEventListener('mouseup', handleResizeMouseUp)
  }

  return {
    leftPaneWidth,
    handleResizeMouseDown,
  }
}
