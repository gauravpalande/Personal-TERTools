// hooks/useProjectDeletion.ts
import { useCallback } from 'react'
import { supabase } from '../../../supabaseClient'

type SetState<T> = React.Dispatch<React.SetStateAction<T>>

/**
 * Encapsulates the "delete project" flow:
 * - Delete INCOMPLETE paving_jobs
 * - Snapshot COMPLETED paving_jobs with project name
 * - Delete UNSCHEDULED vac_jobs for this project
 * - Detach remaining vac_jobs from project (keep project_name_snapshot)
 * - Delete capacities + assignments
 * - Delete project row
 * - Move employees/inventory back to "unassigned" locally
 */
export function useProjectDeletion<
  TProject extends { id: string; name: string },
  TEmployee extends { project_id?: string | null },
  TInventory extends { project_id?: string | null },
>(
  projects: TProject[],
  setProjects: SetState<TProject[]>,
  setEmployees: SetState<TEmployee[]>,
  setInventoryItems: SetState<TInventory[]>,
) {
  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const proj = projects.find((p) => p.id === projectId)

      if (!proj) {
        alert('Project not found in local state.')
        return
      }

      const confirmed = window.confirm(
        `Delete project "${proj.name}"?\n\n` +
          '- All INCOMPLETE paving jobs for this project will be deleted.\n' +
          '- COMPLETED paving jobs will be kept (detached from this project).\n' +
          '- Any UNSCHEDULED vacuum jobs for this project will be deleted.\n' +
          '- Scheduled vacuum jobs will be kept (detached from this project).\n' +
          '- Any employees assigned to this project will be moved back to Employees.',
      )
      if (!confirmed) return

      try {
        // 1) Load paving jobs for this project
        const { data: jobs, error: jobsErr } = await supabase!
          .from('paving_jobs')
          .select('id, is_done')
          .eq('project_id', projectId)

        if (jobsErr) {
          console.error('[projects] paving_jobs fetch error', jobsErr)
          alert(
            `Failed to load paving jobs before delete: ${jobsErr.message}`,
          )
          return
        }

        const allJobs =
          (jobs ?? []) as { id: string; is_done: boolean | null }[]

        const incompleteIds = allJobs
          .filter((j) => j.is_done !== true)
          .map((j) => j.id)

        const completedIds = allJobs
          .filter((j) => j.is_done === true)
          .map((j) => j.id)

        // 2) Delete INCOMPLETE paving jobs
        if (incompleteIds.length > 0) {
          const { error: pjErr } = await supabase!
            .from('paving_jobs')
            .delete()
            .in('id', incompleteIds)

          if (pjErr) {
            console.error(
              '[projects] incomplete paving_jobs delete error',
              pjErr,
            )
            alert(
              `Failed to delete incomplete paving jobs: ${pjErr.message}`,
            )
            return
          }
        }

        // 3) Snapshot COMPLETED paving jobs with project name (keep them as history)
        if (completedIds.length > 0) {
          const { error: histErr } = await supabase!
            .from('paving_jobs')
            .update({
              project_name_snapshot: proj.name,
              project_id: null, // detach from project so FK won't block delete
            })
            .in('id', completedIds)

          if (histErr) {
            console.error(
              '[projects] snapshot completed paving_jobs error',
              histErr,
            )
            alert(
              `Failed to snapshot completed paving jobs before delete: ${histErr.message}`,
            )
            return
          }
        }

        // 4) Handle VAC jobs for this project
        //    - Delete UNSCHEDULED vac jobs
        //    - Detach remaining ones (set project_id = null, snapshot name)
        const { data: vacJobs, error: vacErr } = await supabase!
          .from('vac_jobs')
          .select('id, scheduled_date')
          .eq('project_id', projectId)

        if (vacErr) {
          console.error('[projects] vac_jobs fetch error', vacErr)
          alert(
            `Failed to load vacuum jobs before delete: ${vacErr.message}`,
          )
          return
        }

        const allVacJobs =
          (vacJobs ?? []) as { id: string; scheduled_date: string | null }[]

        const unscheduledVacIds = allVacJobs
          .filter((v) => v.scheduled_date == null)
          .map((v) => v.id)

        const remainingVacIds = allVacJobs
          .filter((v) => v.scheduled_date != null)
          .map((v) => v.id)

        // 4a) Delete UNSCHEDULED vac jobs
        if (unscheduledVacIds.length > 0) {
          const { error: delVacErr } = await supabase!
            .from('vac_jobs')
            .delete()
            .in('id', unscheduledVacIds)

          if (delVacErr) {
            console.error(
              '[projects] unscheduled vac_jobs delete error',
              delVacErr,
            )
            alert(
              `Failed to delete unscheduled vacuum jobs: ${delVacErr.message}`,
            )
            return
          }
        }

        // 4b) Detach remaining vac jobs (keep them on calendar/history)
        if (remainingVacIds.length > 0) {
          const { error: updVacErr } = await supabase!
            .from('vac_jobs')
            .update({
              project_id: null,
              project_name_snapshot: proj.name,
            })
            .in('id', remainingVacIds)

          if (updVacErr) {
            console.error(
              '[projects] detach scheduled vac_jobs error',
              updVacErr,
            )
            alert(
              `Failed to detach scheduled vacuum jobs before delete: ${updVacErr.message}`,
            )
            return
          }
        }

        // 5) Delete role capacities
        const { error: capErr } = await supabase!
          .from('project_role_capacities')
          .delete()
          .eq('project_id', projectId)

        if (capErr) {
          console.error('[projects] role capacities delete error', capErr)
          alert(`Failed to delete role capacities: ${capErr.message}`)
          return
        }

        // 6) Delete project assignments
        const { error: paErr } = await supabase!
          .from('project_assignments')
          .delete()
          .eq('project_id', projectId)

        if (paErr) {
          console.error(
            '[projects] project_assignments delete error',
            paErr,
          )
          alert(
            `Failed to delete project assignments: ${paErr.message}`,
          )
          return
        }

        // 7) Delete project row
        const { data: deletedProj, error: prErr } = await supabase!
          .from('projects')
          .delete()
          .eq('id', projectId)
          .select('id')
          .single()

        if (prErr) {
          console.error('[projects] projects delete error', prErr)
          alert(
            `Failed to delete project row.\n\n` +
              `Details: ${prErr.message ?? JSON.stringify(prErr)}`,
          )
          return
        }

        if (!deletedProj) {
          console.warn(
            '[projects] delete success but no row returned for project',
            projectId,
          )
          alert(
            'Project delete returned no row. This may be blocked by Row Level Security on "projects".',
          )
        }

        // 8) Local state updates: move employees/inventory back to unassigned
        setEmployees((prev) =>
          prev.map((e) =>
            e.project_id === projectId ? { ...e, project_id: null } : e,
          ),
        )

        setInventoryItems((prev) =>
          prev.map((e) =>
            e.project_id === projectId ? { ...e, project_id: null } : e,
          ),
        )

        setProjects((prev) => prev.filter((p) => p.id !== projectId))

        alert(`Project "${proj.name}" deleted.`)
      } catch (e: any) {
        console.error('[projects] delete exception', e)
        alert(
          `Unexpected error while deleting project: ${
            e?.message ?? String(e)
          }`,
        )
      }
    },
    [projects, setEmployees, setInventoryItems, setProjects],
  )

  return { handleDeleteProject }
}
