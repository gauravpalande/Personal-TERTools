// hooks/useViewportHeight.ts
import { useEffect } from 'react'

/**
 * Keeps a CSS custom property aligned with the real visual viewport height.
 *
 * Mobile browsers resize the visual viewport as URL bars show/hide, so this is
 * more reliable than plain 100vh for full-height schedule and board screens.
 */
export function useViewportHeight() {
  useEffect(() => {
    if (typeof window === 'undefined') return

    const setVh = () => {
      const vh = window.innerHeight * 0.01
      document.documentElement.style.setProperty('--vh', `${vh}px`)
    }

    setVh()
    window.addEventListener('resize', setVh)
    window.addEventListener('orientationchange', setVh)

    return () => {
      window.removeEventListener('resize', setVh)
      window.removeEventListener('orientationchange', setVh)
    }
  }, [])
}
