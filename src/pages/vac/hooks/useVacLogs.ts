// hooks/useVacLogs.ts
import type { ProjectLite } from '../../shared/projectTypes'
import { useJobLogs } from '../../shared/hooks/useJobLogs'

type UseVacLogsArgs = {
  actor: string | null
  projects: ProjectLite[]
}

export function useVacLogs({ actor, projects }: UseVacLogsArgs) {
  // Same logic as paving logs, but scoped to VAC jobs
  return useJobLogs({ actor, projects, jobType: 'VAC' })
}
