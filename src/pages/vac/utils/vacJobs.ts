// pages/vac/utils/vacJobs.ts
import { supabase } from '../../../supabaseClient'

const VAC_SCHEDULED_COLOR = '#0a2a5e' // navy blue for unscheduled / active jobs

/**
 * Creates a default UNSCHEDULED vacuum job for a new project.
 * This job appears under "Incomplete & Unscheduled Vacuum Jobs"
 * until the user drags it onto the calendar.
 */
export async function createDefaultVacJobForProject(params: {
  projectId: string
  projectName: string | null
}) {
  const { projectId, projectName } = params

  try {
    const payload = {
      project_id: projectId,
      project_name_snapshot: projectName ?? null,

      // Unschedule by default - appears in "Incomplete & Unscheduled Vacuum Jobs"
      job_date: null,
      scheduled_date: null,

      // Default vacuum job fields
      division: 'Vacuum',
      location: null,
      description: null,
      status: 'scheduled',
      job_hex_color: VAC_SCHEDULED_COLOR,
    }

    const { error } = await supabase.from('vac_jobs').insert(payload)

    if (error) {
      console.error('[vac] createDefaultVacJobForProject error:', error)
    }
  } catch (err) {
    console.error('[vac] unexpected error creating default vac job:', err)
  }
}
