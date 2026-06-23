# TER Tools - Application Functionality Live Doc

Last reviewed from code: May 14, 2026

## Purpose

TER Tools is a React + Supabase operations application for coordinating projects, employees, equipment, field schedules, media, project financial tracking, Gantt planning, and equipment issue reporting. The app is built as a single-page Vite application with responsive desktop and mobile experiences.

## Technology Overview

| Area | Current implementation |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Routing | `react-router-dom` with lazy-loaded page modules |
| Backend | Supabase Auth, Postgres tables/views/RPCs, Storage, Edge Functions |
| Drag and drop | `@hello-pangea/dnd` |
| PDF / exports | `jspdf`, `html2canvas`, `xlsx` |
| Mobile support | Responsive layouts, mobile-specific schedule views, installable notification flow |
| Notifications | Web Push subscriptions persisted in Supabase and delivered through Edge Functions |

## Navigation and Access Control

The main shell exposes these modules:

| Route | Module | Notes |
| --- | --- | --- |
| `/home` | Home / welcome | Default landing page after login |
| `/assignments` | Assignments | Employee/equipment/project assignment board |
| `/archive` | Archive | Restores archived assignment projects |
| `/paving-schedule` | Paving Schedule | Paving job calendar |
| `/vac-schedule` | Vac Schedule | Vacuum division schedule |
| `/project-management` | Project Management | PM employee sections and PNL report access |
| `/pnl/:empId` | PNL Report | Employee-specific PNL table |
| `/companycam` | CompanyCam Media | Project media library |
| `/project-gantt` | Project Gantt | Admin-only Gantt planning board |
| `/reporting` | Reporting | Equipment issue report submission, review, and tracking |

### Access Rules

- Normal users can access the general app modules.
- Limited paving users are restricted to Home and Paving Schedule.
- Project Management is restricted to configured PM admins and configured self-only users.
- Project Gantt is admin-only.
- Project delete actions in Assignments are admin-only.
- Some admin surfaces, such as broadcast notifications and report review, are only shown when PM admin access is detected.

### Session Behavior

- The app tracks user activity in local storage.
- Users are automatically signed out after 3 days of inactivity.
- Manual logout is available from several module headers/menus.

## Home

The Home page acts as the app welcome and launch area.

Primary functions:

- Presents the user-facing entry point after login.
- Provides module navigation through the shared sidebar.
- Supports compact/mobile sidebar behavior.
- Includes phone notification settings where supported.
- Shows admin broadcast notification controls for admins.

## Assignments

The Assignments module is the main employee/equipment/project assignment board.

### Core Capabilities

- Load active projects, employees, equipment, current assignments, assignment notes, and capacity data.
- Display employees, equipment inventory, or material inventory in the available pane.
- Display project cards/columns in the main assignment board.
- Switch between employee, equipment inventory, material inventory, and mobile project modes.
- Search available employees/equipment/materials.
- Search projects.
- Select an available resource to filter or focus assigned projects.
- Print the current available Employees, Equipment Inventory, or Material Inventory column, including all visible grouped entries.
- Drag employees or equipment into projects.
- Move assigned employees between projects.
- Track and persist assignment notes per employee/project pairing.
- Enforce duplicate assignment and project-capacity rules through drag/drop helpers.
- Provide desktop and mobile-specific assignment views.
- Persist left-pane width for desktop users.

### Employee Management

- Add employee from the assignment page.
- Edit existing employee details.
- Delete employee from local assignment view and associated assignments.
- Normalize employee role/designation data for assignment grouping.
- Support role-based employee columns.
- Add custom employee sections and add employees directly into those sections.
- Double-click custom employee sections to open the edit modal; the modal includes section delete when the section is empty.

### Equipment Management

- Add equipment from the assignment page.
- Edit equipment details.
- Delete equipment from local assignment view.
- Group equipment by category.
- Equipment inventory is backed by `equipment` + `equipment_categories` (loaded via `v_equipment_with_project`).
- Add equipment inventory sections/categories and add equipment directly into those sections.
- Double-click equipment inventory sections/categories to open the edit modal; the modal includes section delete when the section is empty.
- Build equipment display labels from equipment number, make, model, and category data.

### Material Inventory

- Add material inventory sections.
- Add material items directly into material sections.
- Double-click material sections to open the edit modal; the modal includes section delete when the section is empty.
- Double-click material items to open the edit modal; the modal includes material delete.
- Track an editable available count for each material item.
- Dragging material to a project decrements available count and increments the project's assigned material count.
- Material counts can be manually adjusted with plus/minus controls.
- Material inventory sections/items are persisted separately from employee and equipment assignment behavior.

### Project Management Within Assignments

- Create new projects through the shared project creation dialog.
- Edit project details.
- Archive projects.
- Admin-only project deletion.
- Deleting a project removes project/assignment links while preserving paving/vac jobs by unlinking or detaching as needed.
- Archiving a project unassigns employees/equipment and makes the project restorable from Archive.

### Assignment Import

- Import assignments from Excel.
- Supports legacy combined job/hour cell formats and split job-row/hour-row formats.
- Applies parsed assignments to existing projects and employees.

### Logs

- Assignment movement logs are persisted.
- Project create/update/delete actions are logged.
- Employee create/update actions are logged.
- The Change Logs drawer merges assignment logs and entity edit logs.
- Logs can be filtered by the relevant employee/equipment target.

### Mobile Experience

- Mobile view uses a compact menu and mobile-optimized project cards.
- Mobile users can switch between employees, equipment inventory, material inventory, and projects.
- Mobile users can add sections, double-tap/double-click sections and material items to open edit modals with delete actions, add employees/equipment/materials within sections, and adjust material counts.
- Mobile controls expose add project, edit, archive, logs, and logout workflows.

## Archive

The Archive module manages archived assignment projects.

Capabilities:

- Load archived projects.
- Search archived projects by name, description, or location.
- Show project metadata, including start date, start time, location, archived timestamp, and archived-by user.
- Show past assigned foremen based on archived assignment history.
- Show past assigned equipment based on archived assignment history.
- Restore/unarchive a project so it returns to the Assignment page.
- Clear assignment/project caches after restore.

## Paving Schedule

The Paving Schedule module manages paving jobs on a calendar.

### Desktop Calendar

- Monthly calendar view with Monday-Sunday grid.
- Left panel for incomplete and unscheduled paving jobs.
- Drag unscheduled jobs onto calendar days.
- Drag scheduled jobs between days.
- Drag scheduled jobs back to unscheduled.
- Add a paving job from the unscheduled panel or from a calendar day.
- Edit an existing paving job by opening the job modal.
- Delete paving jobs.
- Mark paving jobs as done/undone.
- Completed jobs are visually differentiated.
- Set and persist project/job color.
- Edit foreman field.
- Edit project notes.
- Foreman suggestions include historical foreman entries and employees with Foreman/FM roles.
- Project names truncate in constrained columns and expand naturally when resized wider.

### Job Creation and Editing

- Create a paving job for an existing project.
- Create a new project during the paving job flow.
- Set scheduled date.
- Set foreman.
- Set project notes.
- Set paving job color.
- Edit existing scheduled or unscheduled jobs.

### Repeating Jobs

- Repeat a scheduled paving job across a date range.
- Optionally skip weekends.
- Repeated jobs preserve relevant scheduling fields while resetting completion state.
- Repeated job creation writes change logs.

### Downloading and Sending Schedules

- Download a monthly paving schedule PDF.
- Download a 3-week paving schedule PDF.
- Send schedule through a Supabase Edge Function.
- PDFs render a Monday-Friday printable grid and include job names, foremen, notes, and job colors.

### Logs

- Paving job actions are logged: add, move, delete, mark done, mark undone, color changes.
- Logs are shown in a Change Logs drawer.
- Logs can be filtered by project/job name.

### Mobile Paving Schedule

- Mobile-specific header/menu.
- Week navigation and selected-day chips.
- Agenda view for the selected day.
- 3-week mobile view.
- Add job from mobile schedule.
- Edit jobs by tapping cards.
- Mark done, repeat, and delete from mobile cards.
- Mobile job cards truncate long names and show notes/foreman summaries.

## Vac Schedule

The Vac Schedule module reuses the paving calendar grid with vac-specific job, employee, and equipment workflows.

### Calendar

- Desktop monthly view.
- Mobile weekly view.
- Vac jobs appear on calendar days.
- Vac jobs can be moved between days.
- Vac jobs can be edited or deleted.
- Vac jobs can be marked done/undone.
- Done jobs use a completed status/color.

### Vac Assignment Pool

- Desktop left panel for Vac Assignments.
- Toggle between employees and equipment.
- Add existing employees or equipment into the vac assignment pool.
- Remove employees or equipment from the pool.
- Resize the left panel.
- Persist and edit employee color values for vac scheduling.

### Creating and Assigning Vac Jobs

- Drag a vac employee onto a day to create a vac job for that employee.
- Click the plus action on a day to select a vac employee before creating a job.
- Prevent duplicate active vac job creation for the same employee on the same date.
- Assign employees to existing jobs.
- Assign equipment to existing jobs.
- Remove equipment from jobs.
- Vac job color follows assigned employee color where applicable.

### Vac Job Details

- Create/edit vac job dialog supports date and vac job fields.
- Job display name uses project snapshot, location/description, division, or job id fallback.
- Vac job notes are supported where the DB schema has `job_notes`.
- The implementation gracefully falls back when optional columns are unavailable.

### Downloads, Sending, and Logs

- Download monthly vac schedule PDF using the shared schedule PDF generator.
- Send vac schedule through the same schedule Edge Function using `mode: "vac"`.
- Vac job actions write change logs using the shared job log mechanism.

## Project Management

Project Management provides PM employee sections and PNL report access.

### Access

- PM admins can view all PM employee sections.
- Self-only PM users can view only their own section when employee email matches their login.
- Unauthorized users are redirected to Home.

### Employee Sections

- Load PM employee sections from `pm_employees`.
- Seed starter employees when no rows exist and the viewer is an admin.
- Search employees by name or email.
- Expand/collapse employee sections.
- Create employee sections as admin.
- Deactivate/delete employee sections as admin.
- Message employee through a `mailto:` link.
- Open each employee's PNL report.

### Summary Metrics

For each employee section, the app can calculate:

- Contract total.
- Job cost total.
- Total COR count.
- COR amount total.
- Gross profit.
- Average margin percentage.

### PM Change Logs

- PM page can show PNL change logs.
- Logs can be filtered by employee.
- Log rows include changed fields, before values, after values, actor data, and timestamps.
- Log detail rows can be expanded/collapsed.

## PNL Report

The PNL Report page is an employee-specific financial worksheet.

### Data and Editing

- Route: `/pnl/:empId`.
- Loads employee header and PNL rows for that employee.
- Automatically creates a blank row if none exist.
- Supports editable rows with:
  - Job number.
  - Job name.
  - Contract amount.
  - Materials.
  - Labor.
  - Equipment.
  - Subcontract.
  - Other.
  - Total CORs.
  - CORs amount.
- Calculates job cost totals.
- Calculates margin percentage.
- Calculates report totals and average margin.
- Debounced autosave persists edits to Supabase.
- Adds new rows.
- Deletes rows through an RPC that records actor context.
- Keeps at least one placeholder row available.

### Export

- Download the PNL report as Excel.
- Excel export includes formulas for job cost totals, margin %, totals, and average margin.

### Navigation

- Back action returns to the stored/source PM route where possible.
- Logout is available from the toolbar.

## CompanyCam Media

The CompanyCam module is an internal project media library for photos and files.

### Project Media Overview

- Lists active projects using assignment project data.
- Shows project name and address/subtitle.
- Shows media summary per project:
  - Photo count.
  - File count.
  - Last updated time.
  - Recent uploaders.
  - Cover image.
  - Up to four preview thumbnails.
- Loads summaries from `project_photo_summary` with fallback to `project_photos`.
- Uses signed Supabase Storage URLs for previews.
- Refresh summaries manually.

### Project Media Modal

Opening a project displays two sections:

- Dailies: daily work progress pictures and documents.
- Project: project progress pictures and documents.

Supported uploads:

- Images.
- PDFs.
- Text files.
- Word documents.
- Excel files.

### Media Item Actions

- Upload multiple files.
- Refresh media.
- Open images in a full-screen modal.
- Download files/images.
- Duplicate media items.
- Set an image as project cover.
- Delete uploads with confirmation.
- Bulk-select items.
- Bulk download.
- Bulk duplicate.
- Bulk set cover using the first selected image.
- Bulk trash/delete.
- Placeholder actions exist for Pages, Reports, Before & After, Share, and Tag; these currently show "not implemented" alerts.

### Photo Modal

The image modal supports:

- Previous/next navigation.
- Keyboard Escape, ArrowLeft, and ArrowRight.
- Zoom in/out.
- Fullscreen mode.
- Download.
- Delete.
- Enter edit mode.
- Sidebar metadata and collaboration tools.

### Photo Details

Each image can have:

- Description.
- Tasks/checklist items.
- Comments.
- Upload metadata.
- Location/taken-at metadata where available.
- Persistent asset record in the project photo asset tables.

### Photo Editing

The built-in editor supports:

- Brightness, contrast, and saturation.
- Rotate.
- Crop.
- Freehand drawing.
- Line and arrow drawing.
- Rectangle and circle annotations.
- Text and timestamp annotations.
- Stickers, including check, X, thumbs up/down, warning, approved, finished, start/end, colored dots, circle check, and circle X.
- Move/resize annotations.
- Save edited render as a new stored PNG render.
- Persist edit document/settings and rendered image path.
- Export edited image locally.

### Security and Sanitization

- Storage paths are validated to stay project-scoped.
- Comment, task, and description text is sanitized.
- Signed URL cache supports preview/thumb/original variants.

## Project Gantt

Project Gantt is an admin-only planning board for assigning project timelines to foreman rows.

### Layout

- Top toolbar with Record, Reset, Accept, Download, Change Logs, and Logout.
- Main Gantt grid with foreman rows.
- Project palette below the grid.
- Timeline bars render across a multi-year monthly view.
- Today marker is displayed.
- Month, week, and day headers appear depending on zoom scale.
- Bottom horizontal scrollbar supports wide timelines.
- Color legend maps project states to colors.

### Foreman Rows

- Load rows from `gantt_foremen`.
- Add rows by typing/filtering and pressing Add/Enter.
- Rename foreman rows.
- Remove rows.
- Rows with assigned timelines are hidden instead of hard-deleted.
- Employee name hints can assist row entry.
- Foreman row changes are logged.

### Project Palette

- Shows unscheduled/available projects.
- Search projects.
- Drag a project onto a foreman row to create a timeline.
- Double-click a project to edit its Gantt display name/state.
- Add Gantt-only projects.
- Special project chips exist for Paving Schedule and Potholing when matching DB rows exist.

### Timeline Management

- Drag timelines between foreman rows.
- Drag timelines back to the palette to delete/hide them.
- Resize timeline start/end dates with handles.
- Double-click a timeline to edit dates and project state.
- Delete timelines from the edit modal.
- Archived base projects/timelines are hidden while archived rather than deleted.
- Gantt-only projects are mirrored into `projects` so timeline foreign keys remain valid.

### Recording Mode

- Record mode creates local draft timeline changes.
- Reset clears recorded drafts.
- Accept persists recorded drafts to the database.

### Export

- Download an 11x17/tabloid PDF of the Project Gantt.
- PDF uses a hidden print view and `html2canvas` export flow.

### Logs

- Logs are persisted for foreman create/update/delete and timeline create/update/delete.
- Change Logs drawer can filter by project.

## Reporting

The Reporting module handles equipment issue reports tied to projects.

### Submit Report

Users can submit a report with:

- Project.
- Assigned equipment, optional.
- Severity from 1 to 5.
- Issue description.
- Draft comments.

Submission behavior:

- Requires signed-in user.
- Sanitizes descriptions and comments.
- Creates a row in `equipment_reports`.
- Creates associated comment rows.
- Notifies admins through the push notification Edge Function.

### Tracking View

The reporting page displays:

- Admin Review section for pending reports, visible to admins.
- My Submitted Reports.
- Open approved reports.
- Archived reports, visible to admins and expandable.
- Search across project and equipment labels.
- Direct linking/highlighting through `/reporting?review=<reportId>`.

### Report Statuses

The code handles these statuses:

- Pending review.
- Approved.
- Denied.
- Done.
- Archived.

### Admin Review

Admins can:

- Approve pending reports.
- Deny pending reports.
- Archive reports.
- Delete reports.
- View archived reports.

### Report Completion and Comments

- Approved reports can be marked done.
- Reports can be commented on.
- Comments notify admins and, when applicable, the original submitter.
- Review decisions and done status notify the submitter.
- Old denied/done reports can be archived through the `archive_old_equipment_reports` RPC.

## Notifications

The app includes browser push notification support.

### User Notification Settings

Users can:

- Enable notifications for the current browser/device.
- Refresh notification registration.
- Send a test notification.
- Disable notifications for the browser.

Support checks:

- Browser notification API.
- Service worker.
- Push manager.
- Notification permission state.

### Admin Broadcasts

Admins can:

- Compose a notification title.
- Compose a body.
- Set a target URL.
- Broadcast to all enabled device subscriptions.

### System Notifications

The app triggers push notifications for:

- New equipment reports needing review.
- New report comments.
- Report approval/denial.
- Reports marked done.

## Shared Components and Cross-Cutting Features

### Shared Project Creation

The shared project creation dialog supports:

- Creating assignment projects.
- Optional paving job foreman suggestions.
- Optional initial paving job date.
- Paving job notes.
- Paving job color.
- Returning created project data to the caller.

### Change Logs Drawer

The shared drawer is reused across:

- Assignments.
- Paving.
- Vac.
- Project Gantt.

It supports legacy/new prop shapes and filter controls supplied by each page.

### Responsive Design

Several modules have explicit mobile paths:

- Main shell compact sidebar.
- Assignments mobile view.
- Paving mobile agenda/3-week view.
- Vac mobile weekly calendar.
- CompanyCam responsive project rows/media modal.
- Reporting responsive form/card layout.

### Error Handling

Common patterns:

- Optimistic UI updates with reload-on-error.
- User-facing alerts for destructive or failed operations.
- Inline status banners for load errors.
- Retry buttons for some load failures.
- Defensive fallback when optional DB columns are missing.

## Supabase Data Surfaces

The code references these major Supabase surfaces:

### Tables / Views / RPCs

- `projects`
- `employees`
- `equipment`
- `v_employees_with_project`
- `v_equipment_with_project`
- `assignment_logs`
- `paving_jobs`
- `vac_jobs`
- `vac_assignment_employees`
- `vac_assignment_equipment`
- `vac_job_employees`
- `vac_job_equipment`
- `paving_logs` / shared job log tables through hooks
- `pm_employees`
- `pm_pnl_rows`
- `v_pm_pnl_change_logs`
- `project_timelines`
- `project_gantt_overrides`
- `gantt_foremen`
- `project_gantt_only_projects`
- `gantt_logs`
- `project_photos`
- `project_photo_summary`
- `project_photo_assets`
- `project_photo_tasks`
- `project_photo_comments`
- `project_photo_edits`
- `equipment_reports`
- `equipment_report_comments`
- `push_subscriptions`
- RPCs including `employee_name_hints`, `pm_delete_pnl_row`, `archive_old_equipment_reports`, `archive_equipment_report`, and `delete_equipment_report`

### Storage

- Project photo/media bucket for CompanyCam-style uploads.
- Edited photo renders are uploaded as PNG files.

### Edge Functions

- Schedule sending function used by Paving and Vac schedules.
- Push notification function used by reports, tests, and broadcasts.
- Cleanup function for old project photos.

## Current Functional Gaps / Placeholders Visible in Code

- CompanyCam bulk actions for Pages, Reports, Create Before & After, Share, and Tag are present in the UI but currently show "not implemented" alerts.
- Vac schedule supports optional `job_notes`; code falls back when the DB column is missing.
- Some Gantt special chips depend on matching special project rows existing in the database.
- Paving/Vac schedule send behavior depends on the matching Supabase Edge Function being available.

## QA / Regression Areas

High-value regression checks after changes:

- Assignment drag/drop employee and equipment flows.
- Assignment Excel import formats.
- Project archive and unarchive.
- Paving drag/drop, repeat, PDF download, and mobile views.
- Vac pool add/remove, job creation from employee, equipment assignment, and PDF download.
- PM permissions for admin vs self-only users.
- PNL autosave, row delete, and Excel export.
- CompanyCam upload, duplicate, cover selection, delete, photo editing, comments, and tasks.
- Gantt timeline create/move/resize/delete, record/accept mode, and PDF export.
- Reporting submit, admin approve/deny, comments, done, archive, and push notifications.
