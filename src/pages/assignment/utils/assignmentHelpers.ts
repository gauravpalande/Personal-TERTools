// pages/assignment/utils/assignmentHelpers.ts

/**
 * Normalize DB / Excel role strings (codes or human-friendly text)
 * into our internal role codes used by UI and capacity logic:
 * PS, FM, OP, PL, WD, LAB, OTHER.
 */
export function normRole(r?: string | null): string {
  const raw = (r ?? '').trim()
  if (!raw) return 'OTHER'

  const upper = raw.toUpperCase()

  // Already codes
  if (upper === 'PS') return 'PS'
  if (upper === 'FM') return 'FM'
  if (upper === 'OP') return 'OP'
  if (upper === 'PL') return 'PL'
  if (upper === 'WD') return 'WD'
  if (upper === 'LAB') return 'LAB'

  // Textual -> codes
  if (upper === 'SUPERINTENDENT') return 'PS'

  if (upper === 'LABORER / FOREMAN') return 'FM'

  if (upper === 'OPERATING ENGINEER FOREMAN') return 'FM'
  if (upper === 'OPERATING ENGINEER') return 'OP'

  if (upper === 'PIPE LAYER') return 'PL'

  if (upper === 'WELDER') return 'WD'

  if (upper === 'LABORER') return 'LAB'
  if (upper === 'LABORER APPRENTICE') return 'LAB'

  // Other roles - choose where you want them; LAB or OTHER
  if (upper === 'TEAMSTER / DRIVER') return 'OP'
  if (upper === 'VAC TRUCK DRIVER') return 'OP'
  if (upper === 'MECHANIC (YARD)') return 'OP'

  return upper
}

/**
 * Unified equipment display name:
 * "{Eqpt#} - {Model} - {Make}"
 * with graceful fallbacks.
 */
export function buildEquipmentLabel(e: {
  eqpt_no?: string | null
  make?: string | null
  model?: string | null
  category_name?: string | null
}): string {
  const eqpt = (e.eqpt_no ?? '').toString().trim()
  const model = (e.model ?? '').toString().trim()
  const make = (e.make ?? '').toString().trim()
  const category = (e.category_name ?? '').toString().trim()

  const parts: string[] = []
  if (eqpt) parts.push(eqpt)
  if (model) parts.push(model)
  if (make) parts.push(make)

  if (parts.length > 0) {
    return parts.join(' - ')
  }

  if (category) return category
  return 'Equipment'
}

// Robust helper: supports "emp:uuid", "eq:uuid", "inv:uuid", etc.
export function getItemIdFromDraggable(draggableId: string): string {
  const idx = draggableId.indexOf(':')
  if (idx === -1) return draggableId
  return draggableId.slice(idx + 1)
}

// Format "HH:MM" or "HH:MM:SS" to "h:MM AM/PM"
export function formatTimeToAmPm(time?: string | null): string | null {
  if (!time) return null

  const parts = time.split(':')
  if (!parts.length) return time

  const hourRaw = Number(parts[0])
  if (Number.isNaN(hourRaw)) return time

  const minuteRaw = parts[1] ? Number(parts[1]) : 0
  if (Number.isNaN(minuteRaw)) return time

  const suffix = hourRaw >= 12 ? 'PM' : 'AM'
  const hour12 = ((hourRaw + 11) % 12) + 1 // 0 -> 12, 13 -> 1, etc.
  const minutesPadded = minuteRaw.toString().padStart(2, '0')

  return `${hour12}:${minutesPadded} ${suffix}`
}
