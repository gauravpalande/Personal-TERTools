// hooks/useAutoLogout.ts
import { useEffect } from 'react'
import { supabase } from '../../../supabaseClient'

// OK: 3 days inactivity
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000

// Tracks current session activity
const STORAGE_KEY = 'ter_lastActivityAt'

// Stores the last activity timestamp from the *previous* session
const PREVIOUS_SESSION_KEY = 'ter_previousSessionAt'

export function useAutoLogout() {
  useEffect(() => {
    const updateLastActivity = () => {
      try {
        localStorage.setItem(STORAGE_KEY, Date.now().toString())
      } catch {}
    }

    // Initialize on mount
    try {
      const existing = localStorage.getItem(STORAGE_KEY)
      if (!existing) updateLastActivity()
    } catch {}

    const events: (keyof DocumentEventMap)[] = [
      'click',
      'keydown',
      'mousemove',
      'scroll',
      'touchstart',
      'visibilitychange',
    ]

    const onActivity = () => {
      // Only count activity while tab is visible
      if (document.visibilityState === 'visible') updateLastActivity()
    }

    events.forEach((evt) =>
      window.addEventListener(evt, onActivity, { passive: true }),
    )

    const interval = window.setInterval(async () => {
      try {
        const val = localStorage.getItem(STORAGE_KEY)
        if (!val) return

        const last = Number(val)
        if (!Number.isFinite(last)) return

        const diff = Date.now() - last
        if (diff >= THREE_DAYS_MS) {
          try {
            // OK: Persist previous session last-activity BEFORE clearing
            try {
              localStorage.setItem(PREVIOUS_SESSION_KEY, String(last))
            } catch {}

            await supabase.auth.signOut()
          } catch (e) {
            console.error('[auto-logout] signOut error', e)
          } finally {
            try {
              localStorage.removeItem(STORAGE_KEY)
            } catch {}
            window.location.href = '/'
          }
        }
      } catch (e) {
        console.error('[auto-logout] error', e)
      }
    }, 60000)

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onActivity))
      clearInterval(interval)
    }
  }, [])
}
