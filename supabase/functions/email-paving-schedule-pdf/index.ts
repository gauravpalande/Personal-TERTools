// @ts-nocheck
// supabase/functions/email-paving-schedule-pdf/index.ts

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1'

// CORS headers so supabase-js can call this function from ter-tools.vercel.app
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

const MAX_SCHEDULE_TEXT_LENGTH = 200_000
const MAX_TITLE_LENGTH = 160

function sanitizePlainTextInput(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLength)
}

// ---------- Date & calendar helpers (Monday-based month grid) ----------

type CalendarCell = {
  isoDate: string
  dayNumber: number
  inMonth: boolean
}

function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfMonth(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), 1)
  d.setHours(0, 0, 0, 0)
  return d
}

function startOfWeekMonday(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() // 0 = Sun, 1 = Mon, ...
  const diff = (day + 6) % 7 // convert so Mon=0
  d.setDate(d.getDate() - diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function buildMonthGrid(month: number, year: number): CalendarCell[] {
  const currentMonth = new Date(year, month - 1, 1)
  const monthStart = startOfMonth(currentMonth)
  const gridStart = startOfWeekMonday(monthStart)
  const result: CalendarCell[] = []

  for (let i = 0; i < 42; i++) {
    const date = addDays(gridStart, i)
    result.push({
      isoDate: toISODate(date),
      dayNumber: date.getDate(),
      inMonth: date.getMonth() === currentMonth.getMonth(),
    })
  }

  return result
}

// ---------- Parse scheduleText into structured jobs ----------

type JobInfo = {
  title: string
  foreman?: string | null
  notes?: string | null
  done?: boolean
  employees?: string | null
  equipment?: string | null
  colorHex?: string | null // OK: NEW: inline per-job color from __COLOR__ token
  raw?: string
}

type DayJobs = { label: string; jobs: JobInfo[] }

// Extract day number (1-31) from "Mon, Dec 1" etc.
function getDayNumberFromLabel(label: string): number | null {
  const match = label.match(/(\d{1,2})$/)
  if (!match) return null
  return Number(match[1])
}

function isValidHex6(v: any): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())
}

// Parse one job line like:
//  "- CVWD MSR- 6292 (Foreman: Javier ) | Notes: Night Work ... [Done] __COLOR__=#0a2a5e"
function parseJobLine(line: string): JobInfo {
  let text = line.trim()
  const original = text

  // Strip leading bullet
  text = text.replace(/^[--]\s*/, '')

  // OK: NEW: Extract optional inline color token and remove it from the visible text
  let colorHex: string | null = null
  const colorMatch = text.match(/__COLOR__=(#[0-9a-fA-F]{6})/)

  if (colorMatch && isValidHex6(colorMatch[1])) {
    colorHex = colorMatch[1].trim()
    text = text.replace(/\s*__COLOR__=#[0-9a-fA-F]{6}\s*/g, ' ').trim()
  }

  // Detect [Done]
  let done = false
  if (/\[Done\]\s*$/i.test(text)) {
    done = true
    text = text.replace(/\s*\[Done\]\s*$/i, '').trim()
  }

  let notes: string | null = null
  let foreman: string | null = null

  // Split notes with " | Notes:"
  const notesIdx = text.indexOf('| Notes:')
  if (notesIdx >= 0) {
    const left = text.slice(0, notesIdx).trim()
    const notesPart = text.slice(notesIdx + '| Notes:'.length).trim()
    text = left
    if (notesPart) notes = notesPart
  }

  // Extract "(Foreman: ... )"
  const m = text.match(/\(Foreman:\s*([^)]*?)\)/i)
  if (m) {
    foreman = m[1].trim()
    text = text.replace(/\(Foreman:[^)]*\)/i, '').trim()
  }

  const title = text.trim()

  return {
    title: title || original,
    foreman: foreman || undefined,
    notes: notes || undefined,
    done,
    colorHex: colorHex || undefined,
    raw: original,
  }
}

function parseEmployeeOrEquipmentLine(
  line: string,
): { kind: 'employees' | 'equipment'; value: string } | null {
  const m = line.match(/^(Employees|Equipment)\s*:\s*(.*)$/i)
  if (!m) return null
  const kind = m[1].toLowerCase() === 'employees' ? 'employees' : 'equipment'
  const value = (m[2] ?? '').trim()
  if (!value) return null
  return { kind, value }
}

// Parse the text schedule that the React page sends.
function parseScheduleText(scheduleText: string): DayJobs[] {
  const lines = scheduleText.split('\n')

  const dayJobs: DayJobs[] = []
  let currentDay: DayJobs | null = null
  let inUnscheduled = false

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    // Skip header line
    if (
      line.startsWith('Paving Schedule') ||
      line.startsWith('Vacuum Schedule')
    ) {
      continue
    }

    // Detect unscheduled sections from client strings
    if (/^Unscheduled\b/i.test(line)) {
      inUnscheduled = true
      currentDay = null
      continue
    }

    if (inUnscheduled) {
      // ignore unscheduled section entirely in the calendar layout
      continue
    }

    // Day header lines from React, e.g. "Mon, Dec 1"
    if (/^[A-Z][a-z]{2},/.test(line)) {
      currentDay = { label: line, jobs: [] }
      dayJobs.push(currentDay)
      continue
    }

    // Attach Employees/Equipment lines to the last job under this day
    if (currentDay && currentDay.jobs.length > 0) {
      const parsed = parseEmployeeOrEquipmentLine(line)
      if (parsed) {
        const lastJob = currentDay.jobs[currentDay.jobs.length - 1]
        if (parsed.kind === 'employees') lastJob.employees = parsed.value
        if (parsed.kind === 'equipment') lastJob.equipment = parsed.value
        continue
      }
    }

    // Job line under a day
    if (currentDay && (line.startsWith('-') || line.startsWith('-'))) {
      const job = parseJobLine(line)

      // Ignore fake "No jobs" rows so weekends with "No jobs" are treated as empty
      const normTitle = job.title.trim().toLowerCase()
      if (normTitle === 'no jobs' && !job.foreman && !job.notes && !job.done) {
        continue
      }

      currentDay.jobs.push(job)
    }
  }

  return dayJobs
}

// Word-wrap helper
function wrapLines(
  text: string,
  maxWidth: number,
  font: any,
  fontSize: number,
): string[] {
  if (!text) return []
  const words = text.split(/\s+/)
  const out: string[] = []
  let current = ''

  for (const word of words) {
    const tentative = current ? current + ' ' + word : word
    const w = font.widthOfTextAtSize(tentative, fontSize)
    if (w <= maxWidth) current = tentative
    else {
      if (current) out.push(current)
      current = word
    }
  }
  if (current) out.push(current)
  return out
}

// ---------- Color helpers ----------

// Paving-only (existing behavior)
const PROJECT_COLOR_HEX_MAP: Record<string, string> = {
  'CVWD MSR- 6292': '#14532d',
  'APU Summit Ct - 6355': '#eab308',
  'laguna Niguel': '#ec4899',
  'EVMWD Daley A - 6289': '#38bdf8',
  'Rosehills- Sycamore Valley': '#7f1d1d',
}

const FALLBACK_COLORS = [
  '#0f766e',
  '#f97316',
  '#22c55e',
  '#6366f1',
  '#06b6d4',
  '#a855f7',
  '#facc15',
  '#db2777',
]

// Vac fallback colors (ONLY if no inline color token)
const VAC_NAVY_HEX = '#0a2a5e'
const VAC_DONE_HEX = '#15803d'

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  const r = ((num >> 16) & 0xff) / 255
  const g = ((num >> 8) & 0xff) / 255
  const b = (num & 0xff) / 255
  return { r, g, b }
}

function hashStringToIndex(str: string, modulo: number): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  }
  return hash % modulo
}

function getProjectColorHexFromTitle(title: string): string {
  const lower = title.toLowerCase()
  for (const key of Object.keys(PROJECT_COLOR_HEX_MAP)) {
    if (lower.startsWith(key.toLowerCase())) return PROJECT_COLOR_HEX_MAP[key]
  }
  const idx = hashStringToIndex(lower, FALLBACK_COLORS.length)
  return FALLBACK_COLORS[idx]
}

function getJobBarColor(job: JobInfo, mode: 'paving' | 'vac') {
  // OK: VAC: prefer inline token color, fallback to navy/green
  if (mode === 'vac') {
    const hex = isValidHex6(job?.colorHex)
      ? job.colorHex!
      : job?.done
      ? VAC_DONE_HEX
      : VAC_NAVY_HEX

    const { r, g, b } = hexToRgb(hex)
    return rgb(r, g, b)
  }

  // paving behavior unchanged
  const title = (job.title || job.raw || '').trim() || 'default'
  const baseHex = getProjectColorHexFromTitle(title)
  const { r, g, b } = hexToRgb(baseHex)

  if (!job.done) return rgb(r, g, b)

  const gray = { r: 0.75, g: 0.75, b: 0.75 }
  const mix = 0.55
  return rgb(
    r * mix + gray.r * (1 - mix),
    g * mix + gray.g * (1 - mix),
    b * mix + gray.b * (1 - mix),
  )
}

// ---------- Main handler ----------

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        ...corsHeaders,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    })
  }

  try {
    const body = await req.json().catch(() => ({} as any))

    const rawMonth = body.month ?? body.monthNumber ?? body.m
    const rawYear = body.year ?? body.y

    const month = Number(rawMonth)
    const year = Number(rawYear)

    const scheduleTextRaw = body.scheduleText ?? body.schedule ?? body.text ?? ''
    const scheduleText = sanitizePlainTextInput(
      scheduleTextRaw,
      MAX_SCHEDULE_TEXT_LENGTH,
    )

    const mode = body.mode === 'vac' ? 'vac' : 'paving'
    const clientTitle =
      typeof body.title === 'string'
        ? sanitizePlainTextInput(body.title, MAX_TITLE_LENGTH).trim()
        : undefined

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return new Response(
        JSON.stringify({ error: 'Month must be an integer between 1 and 12.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return new Response(
        JSON.stringify({ error: 'Year must be an integer between 2000 and 2100.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (!month || !year) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: month, year' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    const dayJobs: DayJobs[] =
      scheduleText && scheduleText.trim().length > 0
        ? parseScheduleText(scheduleText)
        : []

    const monthGrid = buildMonthGrid(month, year)

    const jobsByDate = new Map<string, JobInfo[]>()

    for (const day of dayJobs) {
      const dayNum = getDayNumberFromLabel(day.label)
      if (!dayNum) continue
      const date = new Date(year, month - 1, dayNum)
      const iso = toISODate(date)
      jobsByDate.set(iso, day.jobs)
    }

    // ---------- Smart weekends: only show Sat/Sun if they have real jobs ----------

    let hasAnySaturdayJobs = false
    let hasAnySundayJobs = false

    for (const cell of monthGrid) {
      const date = new Date(cell.isoDate + 'T00:00:00')
      const weekday = date.getDay() // 0=Sun,6=Sat
      const jobs = jobsByDate.get(cell.isoDate) ?? []
      if (jobs.length === 0) continue
      if (weekday === 6) hasAnySaturdayJobs = true
      if (weekday === 0) hasAnySundayJobs = true
    }

    const weekdaysAll = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    const visibleDayIndexes: number[] = [0, 1, 2, 3, 4]
    if (hasAnySaturdayJobs) visibleDayIndexes.push(5)
    if (hasAnySundayJobs) visibleDayIndexes.push(6)
    const visibleColsCount = visibleDayIndexes.length

    // ---------- Build PDF ----------

    const pdfDoc = await PDFDocument.create()

    const titleFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    const textFont = await pdfDoc.embedFont(StandardFonts.Helvetica)

    const titleSize = 18
    const headerSize = 10
    const dayNumberSize = 9
    const jobTitleSize = 7
    const jobMetaSize = 6

    const DAY_HEADER_H = 18
    const TITLE_LINE_H = jobTitleSize + 2
    const META_LINE_H = jobMetaSize + 2
    const CELL_TOP_PADDING = 6
    const CELL_BOTTOM_PADDING = 6
    const JOB_GAP = 4
    const MIN_CELL_HEIGHT = 52

    const jobTitleTextColor = rgb(1, 1, 1)
    const jobMetaTextColor = rgb(1, 1, 1)
    const dayOutsideColor = rgb(0.96, 0.96, 0.96)
    const lineColor = rgb(0.85, 0.85, 0.85)

    const monthName = new Date(year, month - 1, 1).toLocaleString('en-US', {
      month: 'long',
    })
    const scheduleLabel = mode === 'vac' ? 'Vacuum Schedule' : 'Paving Schedule'
    const title = clientTitle ?? `${scheduleLabel} - ${monthName} ${year}`

    pdfDoc.setTitle(title)

    const weeks: CalendarCell[][] = []
    for (let w = 0; w < 6; w++) weeks.push(monthGrid.slice(w * 7, (w + 1) * 7))

    const pageWidth = 842
    const pageHeight = 595
    const margin = 36
    const headerRowHeight = 20

    const calendarLeft = margin
    const calendarRight = pageWidth - margin
    const calendarWidth = calendarRight - calendarLeft
    const colWidth = calendarWidth / visibleColsCount
    const paddingX = 4
    const maxTextWidth = colWidth - paddingX * 2

    function estimateCellHeight(jobs: JobInfo[]): number {
      if (!jobs || jobs.length === 0) return MIN_CELL_HEIGHT

      let h = CELL_TOP_PADDING + DAY_HEADER_H

      for (const job of jobs) {
        const titleText = job.title || job.raw || ''
        const titleLines = titleText
          ? wrapLines(titleText, maxTextWidth - 4, textFont, jobTitleSize)
          : []

        const foremanLines = job.foreman
          ? wrapLines(
              `Foreman: ${job.foreman}`,
              maxTextWidth - 4,
              textFont,
              jobMetaSize,
            )
          : []

        const notesLines = job.notes
          ? wrapLines(
              `Notes: ${job.notes}`,
              maxTextWidth - 4,
              textFont,
              jobMetaSize,
            )
          : []

        const employeesLines = job.employees
          ? wrapLines(
              `Employees: ${job.employees}`,
              maxTextWidth - 4,
              textFont,
              jobMetaSize,
            )
          : []

        const equipmentLines = job.equipment
          ? wrapLines(
              `Equipment: ${job.equipment}`,
              maxTextWidth - 4,
              textFont,
              jobMetaSize,
            )
          : []

        const totalLines =
          titleLines.length +
          foremanLines.length +
          notesLines.length +
          employeesLines.length +
          equipmentLines.length

        if (totalLines > 0) {
          let cardHeight = 4
          if (titleLines.length) cardHeight += TITLE_LINE_H * titleLines.length
          if (foremanLines.length)
            cardHeight += 2 + META_LINE_H * foremanLines.length
          if (notesLines.length) cardHeight += 2 + META_LINE_H * notesLines.length
          if (employeesLines.length)
            cardHeight += 2 + META_LINE_H * employeesLines.length
          if (equipmentLines.length)
            cardHeight += 2 + META_LINE_H * equipmentLines.length
          cardHeight += 2
          h += cardHeight + 2
        }

        h += JOB_GAP
      }

      h += CELL_BOTTOM_PADDING
      return Math.max(MIN_CELL_HEIGHT, h)
    }

    const weekHeights: number[] = weeks.map((week) => {
      let maxH = MIN_CELL_HEIGHT
      for (const cell of week) {
        const jobs = jobsByDate.get(cell.isoDate) ?? []
        const h = estimateCellHeight(jobs)
        if (h > maxH) maxH = h
      }
      return maxH
    })

    let page = pdfDoc.addPage([pageWidth, pageHeight])
    let { width, height } = page.getSize()

    function drawHeader(p: any): number {
      const pageTop = height - margin
      const titleY = pageTop - 10

      const titleWidthPx = titleFont.widthOfTextAtSize(title, titleSize)
      p.drawText(title, {
        x: (width - titleWidthPx) / 2,
        y: titleY,
        size: titleSize,
        font: titleFont,
        color: rgb(0, 0, 0),
      })

      const calendarTop = titleY - 20

      visibleDayIndexes.forEach((dayIndex, idx) => {
        const label = weekdaysAll[dayIndex]
        const txtW = titleFont.widthOfTextAtSize(label, headerSize)
        const x = calendarLeft + idx * colWidth + colWidth / 2 - txtW / 2
        const y = calendarTop - headerRowHeight + 5

        p.drawText(label, {
          x,
          y,
          size: headerSize,
          font: titleFont,
          color: rgb(0.2, 0.2, 0.2),
        })
      })

      return calendarTop - headerRowHeight
    }

    let yCursor = drawHeader(page)
    const minBottom = margin

    function newCalendarPage(): void {
      page = pdfDoc.addPage([pageWidth, pageHeight])
      const size = page.getSize()
      width = size.width
      height = size.height
      yCursor = drawHeader(page)
    }

    for (let wIndex = 0; wIndex < weeks.length; wIndex++) {
      const week = weeks[wIndex]
      const rowHeight = weekHeights[wIndex]

      if (yCursor - rowHeight < minBottom) newCalendarPage()

      const rowTop = yCursor
      const rowBottom = rowTop - rowHeight

      for (let visIdx = 0; visIdx < visibleColsCount; visIdx++) {
        const dayIndex = visibleDayIndexes[visIdx]
        const cell = week[dayIndex]
        const cellLeft = calendarLeft + visIdx * colWidth
        const cellTop = rowTop
        const cellBottom = rowBottom

        page.drawRectangle({
          x: cellLeft,
          y: cellBottom,
          width: colWidth,
          height: rowHeight,
          borderColor: rgb(0.7, 0.7, 0.7),
          borderWidth: 0.5,
          color: cell.inMonth ? undefined : dayOutsideColor,
        })

        if (visIdx < visibleColsCount - 1) {
          const vx = cellLeft + colWidth
          page.drawLine({
            start: { x: vx, y: cellBottom },
            end: { x: vx, y: cellTop },
            color: lineColor,
            thickness: 0.5,
          })
        }

        const dayStr = String(cell.dayNumber)
        const dayWidthPx = textFont.widthOfTextAtSize(dayStr, dayNumberSize)
        page.drawText(dayStr, {
          x: cellLeft + colWidth - dayWidthPx - 4,
          y: cellTop - 12,
          size: dayNumberSize,
          font: textFont,
          color: cell.inMonth ? rgb(0, 0, 0) : rgb(0.6, 0.6, 0.6),
        })

        const jobs = jobsByDate.get(cell.isoDate) ?? []
        if (jobs.length === 0) continue

        let y = cellTop - (DAY_HEADER_H + CELL_TOP_PADDING)

        for (const job of jobs) {
          const barColor = getJobBarColor(job, mode)

          const titleText = job.title || job.raw || ''
          const titleLines = titleText
            ? wrapLines(titleText, maxTextWidth - 4, textFont, jobTitleSize)
            : []

          const foremanLines = job.foreman
            ? wrapLines(
                `Foreman: ${job.foreman}`,
                maxTextWidth - 4,
                textFont,
                jobMetaSize,
              )
            : []

          const notesLines = job.notes
            ? wrapLines(
                `Notes: ${job.notes}`,
                maxTextWidth - 4,
                textFont,
                jobMetaSize,
              )
            : []

          const employeesLines = job.employees
            ? wrapLines(
                `Employees: ${job.employees}`,
                maxTextWidth - 4,
                textFont,
                jobMetaSize,
              )
            : []

          const equipmentLines = job.equipment
            ? wrapLines(
                `Equipment: ${job.equipment}`,
                maxTextWidth - 4,
                textFont,
                jobMetaSize,
              )
            : []

          const totalLines =
            titleLines.length +
            foremanLines.length +
            notesLines.length +
            employeesLines.length +
            equipmentLines.length

          if (totalLines === 0) continue

          let cardHeight = 4
          if (titleLines.length) cardHeight += (jobTitleSize + 2) * titleLines.length
          if (foremanLines.length)
            cardHeight += 2 + (jobMetaSize + 2) * foremanLines.length
          if (notesLines.length)
            cardHeight += 2 + (jobMetaSize + 2) * notesLines.length
          if (employeesLines.length)
            cardHeight += 2 + (jobMetaSize + 2) * employeesLines.length
          if (equipmentLines.length)
            cardHeight += 2 + (jobMetaSize + 2) * equipmentLines.length
          cardHeight += 2

          if (y - cardHeight < cellBottom + CELL_BOTTOM_PADDING) break

          const cardBottom = y - cardHeight

          page.drawRectangle({
            x: cellLeft + paddingX,
            y: cardBottom,
            width: maxTextWidth,
            height: cardHeight,
            color: barColor,
          })

          let textY = y - 2 - jobTitleSize

          for (const line of titleLines) {
            page.drawText(line, {
              x: cellLeft + paddingX + 2,
              y: textY,
              size: jobTitleSize,
              font: textFont,
              color: jobTitleTextColor,
            })
            textY -= jobTitleSize + 2
          }

          const drawMetaBlock = (lines: string[]) => {
            if (!lines.length) return
            textY -= 2
            for (const line of lines) {
              page.drawText(line, {
                x: cellLeft + paddingX + 2,
                y: textY,
                size: jobMetaSize,
                font: textFont,
                color: jobMetaTextColor,
              })
              textY -= jobMetaSize + 2
            }
          }

          drawMetaBlock(foremanLines)
          drawMetaBlock(notesLines)
          drawMetaBlock(employeesLines)
          drawMetaBlock(equipmentLines)

          y = cardBottom - JOB_GAP
          if (y < cellBottom + CELL_BOTTOM_PADDING) break
        }
      }

      yCursor = rowBottom
    }

    const pdfBytes = await pdfDoc.save()
    const filenamePrefix = mode === 'vac' ? 'vacuum-schedule' : 'paving-schedule'

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filenamePrefix}-${year}-${String(month).padStart(2, '0')}.pdf"`,
      },
    })
  } catch (err) {
    console.error('[email-paving-schedule-pdf] error', err)
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : String(err),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }
})
