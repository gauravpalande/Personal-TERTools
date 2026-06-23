// hooks/useIsMobile.ts
import { useEffect, useState } from 'react'

const MOBILE_MEDIA_QUERY = '(max-width: 1024px)'
const MOBILE_USER_AGENT_PATTERN = /Mobi|Android|iPhone|iPad|iPod/i

/**
 * Detects mobile-style layout needs from both viewport width and mobile user
 * agents so tablet browsers get the same compact UI as narrow windows.
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const ua = navigator.userAgent || navigator.vendor || ''
    const isMobileUA = MOBILE_USER_AGENT_PATTERN.test(ua)

    const mq = window.matchMedia(MOBILE_MEDIA_QUERY)

    const update = () => {
      setIsMobile(isMobileUA || mq.matches)
    }

    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return isMobile
}
