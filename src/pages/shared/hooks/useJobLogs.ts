// hooks/useJobLogs.ts
import { useMemo, useState } from 'react'
import { supabase } from '../../../supabaseClient'
import type { ChangeLogItem } from '../components/ChangeLogsDrawer'
import type { ProjectLite } from '../projectTypes'
import type {
  PavingLogEntry,
  PavingLogAction,
} from '../../paving/types'

// We'll use the same table for both PAVING and VAC,
// distinguished by the job_type column.
const LOGS_TABLE = 'paving_logs'

export type JobLogType = 'PAVING' | 'VAC'

type UseJobLogsArgs = {
  actor: string | null
  projects: ProjectLite[]
  jobType: JobLogType
}

type DbRow = {
  id: string
  at: string
  actor: string | null
  job_id: string | null
  job_title: string
  action: string | null
  from_value: string | null
  to_value: string | null
  job_type?: string | null
}

function mapRow(r: DbRow): PavingLogEntry {
  return {
    id: r.id,
    at: r.at,
    actor: r.actor ?? null,
    jobId: r.job_id ?? '',
    jobTitle: r.job_title,
    action: (r.action ?? 'MOVE') as PavingLogAction,
    fromValue: r.from_value ?? null,
    toValue: r.to_value ?? null,
    source: 'realtime',
  }
}

/**
 * Generic job logs hook used by:
 * - Paving schedule (jobType = 'PAVING')
 * - Vac schedule (jobType = 'VAC')
 */
export function useJobLogs({ actor, projects, jobType }: UseJobLogsArgs) {
  const [logs, setLogs] = useState<PavingLogEntry[]>([])
  const [showLogs, setShowLogs] = useState(false)
  const [logFilterProjectName, setLogFilterProjectName] =
    useState<string>('')

  function pushLog(entry: PavingLogEntry) {
    setLogs((prev) => [entry, ...prev].slice(0, 200))
  }

  async function persistLog(entry: PavingLogEntry) {
    try {
      const jobIdForLog: string | null =
        entry.action === 'DELETE' ? null : entry.jobId

      const payload = {
        at: entry.at,
        actor: entry.actor ?? actor ?? null,
        job_id: jobIdForLog,
        job_title: entry.jobTitle,
        action: entry.action,
        from_value: entry.fromValue,
        to_value: entry.toValue,
        job_type: jobType, //  key difference
      }

      const { error } = await supabase!
        .from(LOGS_TABLE)
        .insert(payload)

      if (error) {
        console.error('[job logs] insert failed', error)
      }
    } catch (e) {
      console.error('[job logs] persist error', e)
    }
  }

  async function loadLogs() {
    const { data, error } = await supabase!
      .from(LOGS_TABLE)
      .select('*')
      .eq('job_type', jobType) //  filter by PAVING vs VAC
      .order('at', { ascending: false })
      .limit(100)

    if (error) {
      console.error('[job logs] load failed', error)
      return
    }

    setLogs(((data ?? []) as DbRow[]).map(mapRow))
  }

  const projectNameOptions = useMemo(() => {
    const set = new Set<string>()

    projects.forEach((p) => {
      if (p.name) set.add(p.name)
    })
    logs.forEach((l) => {
      if (l.jobTitle) set.add(l.jobTitle)
    })

    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [projects, logs])

  const filteredLogs = useMemo(
    () =>
      !logFilterProjectName
        ? logs
        : logs.filter((l) => l.jobTitle === logFilterProjectName),
    [logs, logFilterProjectName],
  )

  const changeLogItems: ChangeLogItem[] = useMemo(
    () =>
      filteredLogs.map((l) => ({
        id: l.id,
        at: l.at,
        actor: l.actor,
        title: l.jobTitle,
        subtitle: `${l.action}: ${l.fromValue ?? '-'} -> ${
          l.toValue ?? '-'
        }`,
      })),
    [filteredLogs],
  )

  return {
    showLogs,
    setShowLogs,
    logFilterProjectName,
    setLogFilterProjectName,
    changeLogItems,
    projectNameOptions,
    pushLog,
    persistLog,
    loadLogs,
  }
}
