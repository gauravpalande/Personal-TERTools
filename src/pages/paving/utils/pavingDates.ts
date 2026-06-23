// pages/paving/utils/pavingDates.ts

import type { GridDay } from '../types'

export function toISODate(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

// Monday-based start-of-week (for monthly desktop grid)
export function startOfWeekMonday(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() // 0 = Sun, 1 = Mon, ...
  const diff = (day + 6) % 7 // convert so Mon=0
  d.setDate(d.getDate() - diff)
  d.setHours(0, 0, 0, 0)
  return d
}

// Sunday-based start-of-week (for mobile weekly grid)
export function startOfWeekSunday(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() // 0 = Sunday
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}

export function startOfMonth(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), 1)
  d.setHours(0, 0, 0, 0)
  return d
}

export function parseDayFromDroppable(id: string): string | null {
  if (!id.startsWith('paving-day:')) return null
  return id.slice('paving-day:'.length)
}

export function formatDayLabel(dateStr: string | null): string {
  if (!dateStr) return 'Unscheduled'
  return dateStr
}

// optional helper if you want a reusable month/week grid in future
export function buildMonthGridDays(currentMonth: Date): GridDay[] {
  const monthStart = startOfMonth(currentMonth)
  const gridStart = startOfWeekMonday(monthStart)
  const result: GridDay[] = []

  for (let i = 0; i < 42; i++) {
    const date = addDays(gridStart, i)
    result.push({
      date,
      inMonth: date.getMonth() === currentMonth.getMonth(),
    })
  }
  return result
}

export function buildWeekGridDays(weekStart: Date): GridDay[] {
  const start = startOfWeekSunday(weekStart)
  const result: GridDay[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i)
    result.push({
      date,
      inMonth: true,
    })
  }
  return result
}
