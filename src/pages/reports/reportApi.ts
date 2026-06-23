import { supabase } from "../../supabaseClient";
import { buildEquipmentLabel } from "../assignment/utils/assignmentHelpers";
import type {
  EquipmentReport,
  ReportComment,
  ReportEquipment,
  ReportProject,
} from "./types";

type PushNotifyResponse = {
  ok?: boolean;
  sent?: number;
  attempted?: number;
  errors?: Array<{ error?: string }>;
};

function requireSupabase() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

function cleanText(value: string, maxLength: number) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}

export function sanitizeReportText(value: string) {
  return cleanText(value, 4000);
}

export function sanitizeReportComment(value: string) {
  return cleanText(value, 1000);
}

export async function getCurrentActor() {
  const { data, error } = await requireSupabase().auth.getUser();
  if (error) throw error;
  return {
    userId: data.user?.id ?? null,
    email: data.user?.email ?? null,
  };
}

export async function loadReportProjects(): Promise<ReportProject[]> {
  const { data, error } = await requireSupabase()
    .from("projects")
    .select("id, name")
    .eq("is_archived", false)
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: String(row.id),
    name: String(row.name ?? "Project"),
  }));
}

export async function loadReportEquipment(): Promise<ReportEquipment[]> {
  const { data, error } = await requireSupabase()
    .from("v_equipment_with_project")
    .select("*")
    .order("eqpt_no", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map((row: any) => {
      const id = row.id ?? row.equipment_id ?? row.inventory_id;
      if (!id) return null;
      return {
        id: String(id),
        project_id: row.project_id ? String(row.project_id) : null,
        label: buildEquipmentLabel(row),
        eqpt_no: row.eqpt_no ?? null,
        make: row.make ?? null,
        model: row.model ?? null,
        category_name: row.category_name ?? null,
      } satisfies ReportEquipment;
    })
    .filter(Boolean) as ReportEquipment[];
}

export async function createEquipmentReport(input: {
  project: ReportProject;
  equipment: ReportEquipment | null;
  severity: number;
  issueDescription: string;
  comments: string[];
}) {
  const actor = await getCurrentActor();
  if (!actor.userId) throw new Error("Please sign in before submitting a report.");

  const description = sanitizeReportText(input.issueDescription);
  if (!description) throw new Error("Please enter an issue description.");

  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .insert({
      project_id: input.project.id,
      project_name: input.project.name,
      equipment_id: input.equipment?.id ?? null,
      equipment_label: input.equipment?.label ?? null,
      severity: input.severity,
      issue_description: description,
      submitted_by_user_id: actor.userId,
      submitted_by_email: actor.email,
    })
    .select("*")
    .single();

  if (error) throw error;

  const comments = input.comments.map(sanitizeReportComment).filter(Boolean);
  if (comments.length > 0) {
    const { error: commentError } = await requireSupabase()
      .from("equipment_report_comments")
      .insert(
        comments.map((comment) => ({
          report_id: data.id,
          comment_text: comment,
          created_by_user_id: actor.userId,
          created_by_email: actor.email,
        })),
      );
    if (commentError) throw commentError;
  }

  await notifyAdminsOfSubmittedReport(data as EquipmentReport).catch((notifyError) => {
    console.warn("[reports] admin notification failed", notifyError);
  });

  return data as EquipmentReport;
}

async function notifyAdminsOfSubmittedReport(report: EquipmentReport) {
  const projectName = cleanText(report.project_name, 80);
  const equipmentLabel = cleanText(report.equipment_label ?? "No equipment selected", 80);
  const submittedBy = cleanText(report.submitted_by_email ?? "A user", 80);
  const body = `${projectName} - ${equipmentLabel} - Severity ${report.severity}`;

  const { data, error } = await requireSupabase().functions.invoke<PushNotifyResponse>(
    "push-notifications",
    {
      body: {
        action: "report-submitted",
        title: "Report needs review",
        body: `${submittedBy} submitted: ${body}`,
        url: `/reporting?review=${encodeURIComponent(report.id)}`,
      },
    },
  );

  if (error) throw error;
  if (!data?.ok && (data?.attempted ?? 0) > 0) {
    throw new Error(data?.errors?.[0]?.error ?? "Report notification failed.");
  }
}

async function notifyAdminsOfReportPost(input: {
  report: EquipmentReport;
  commentAuthor: string | null;
}) {
  const projectName = cleanText(input.report.project_name, 80);
  const author = cleanText(input.commentAuthor ?? "A user", 80);

  const { data, error } = await requireSupabase().functions.invoke<PushNotifyResponse>(
    "push-notifications",
    {
      body: {
        action: "report-posted",
        title: "New report comment",
        body: `${author} posted on ${projectName}.`,
        url: `/reporting?review=${encodeURIComponent(input.report.id)}`,
      },
    },
  );

  if (error) throw error;
  if (!data?.ok && (data?.attempted ?? 0) > 0) {
    throw new Error(data?.errors?.[0]?.error ?? "Report comment notification failed.");
  }
}

async function notifyReportSubmitter(input: {
  reportId: string;
  title: string;
  body: string;
}) {
  const { data, error } = await requireSupabase().functions.invoke<PushNotifyResponse>(
    "push-notifications",
    {
      body: {
        action: "report-updated",
        reportId: input.reportId,
        title: input.title,
        body: input.body,
        url: `/reporting?review=${encodeURIComponent(input.reportId)}`,
      },
    },
  );

  if (error) throw error;
  if (!data?.ok && (data?.attempted ?? 0) > 0) {
    throw new Error(data?.errors?.[0]?.error ?? "Report notification failed.");
  }
}

async function loadReportForNotification(reportId: string) {
  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .select("*")
    .eq("id", reportId)
    .single();

  if (error) throw error;
  return data as EquipmentReport;
}

export async function loadOpenEquipmentReports(): Promise<EquipmentReport[]> {
  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .select("*")
    .eq("status", "approved")
    .or("is_archived.is.false,is_archived.is.null")
    .order("submitted_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as EquipmentReport[];
}

export async function loadPendingEquipmentReports(): Promise<EquipmentReport[]> {
  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .select("*")
    .eq("status", "pending")
    .or("is_archived.is.false,is_archived.is.null")
    .order("submitted_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as EquipmentReport[];
}

export async function loadMyEquipmentReports(): Promise<EquipmentReport[]> {
  const actor = await getCurrentActor();
  if (!actor.userId) return [];

  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .select("*")
    .eq("submitted_by_user_id", actor.userId)
    .or("is_archived.is.false,is_archived.is.null")
    .order("submitted_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as EquipmentReport[];
}

export async function archiveOldEquipmentReports() {
  const { error } = await requireSupabase().rpc("archive_old_equipment_reports");
  if (error) throw error;
}

export async function archiveEquipmentReport(reportId: string) {
  const { data, error } = await requireSupabase().rpc(
    "archive_equipment_report",
    { p_report_id: reportId },
  );
  if (error) throw error;
  return data as EquipmentReport;
}

export async function deleteEquipmentReport(reportId: string) {
  const { error } = await requireSupabase().rpc("delete_equipment_report", {
    p_report_id: reportId,
  });
  if (error) throw error;
}

export async function loadArchivedEquipmentReports(): Promise<EquipmentReport[]> {
  const { data, error } = await requireSupabase()
    .from("equipment_reports")
    .select("*")
    .eq("is_archived", true)
    .order("archived_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as EquipmentReport[];
}

export async function loadReportComments(reportId: string): Promise<ReportComment[]> {
  const { data, error } = await requireSupabase()
    .from("equipment_report_comments")
    .select("id, report_id, comment_text, created_by_email, created_at")
    .eq("report_id", reportId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as ReportComment[];
}

export async function createReportComment(reportId: string, commentText: string) {
  const actor = await getCurrentActor();
  if (!actor.userId) throw new Error("Please sign in before commenting.");
  const comment = sanitizeReportComment(commentText);
  if (!comment) throw new Error("Please enter a comment.");

  const { data, error } = await requireSupabase()
    .from("equipment_report_comments")
    .insert({
      report_id: reportId,
      comment_text: comment,
      created_by_user_id: actor.userId,
      created_by_email: actor.email,
    })
    .select("id, report_id, comment_text, created_by_email, created_at")
    .single();

  if (error) throw error;
  const report = await loadReportForNotification(reportId);
  void notifyAdminsOfReportPost({
    report,
    commentAuthor: actor.email,
  }).catch((notifyError) => {
    console.warn("[reports] admin comment notification failed", notifyError);
  });

  if (report.submitted_by_user_id && report.submitted_by_user_id !== actor.userId) {
    void notifyReportSubmitter({
      reportId,
      title: "New comment on your report",
      body: `${actor.email ?? "A user"} commented on ${cleanText(report.project_name, 80)}.`,
    }).catch((notifyError) => {
      console.warn("[reports] submitter comment notification failed", notifyError);
    });
  }
  return data as ReportComment;
}

export async function markEquipmentReportDone(reportId: string) {
  const actor = await getCurrentActor();
  const { error } = await requireSupabase()
    .from("equipment_reports")
    .update({
      status: "done",
      done_by_user_id: actor.userId,
      done_by_email: actor.email,
      done_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (error) throw error;

  const report = await loadReportForNotification(reportId);
  if (report.submitted_by_user_id && report.submitted_by_user_id !== actor.userId) {
    void notifyReportSubmitter({
      reportId,
      title: "Report marked done",
      body: `${cleanText(report.project_name, 80)} has been marked done.`,
    }).catch((notifyError) => {
      console.warn("[reports] submitter done notification failed", notifyError);
    });
  }
}

export async function reviewEquipmentReport(
  reportId: string,
  decision: "approved" | "denied",
) {
  const { error } = await requireSupabase()
    .from("equipment_reports")
    .update({ status: decision })
    .eq("id", reportId);

  if (error) throw error;

  const report = await loadReportForNotification(reportId);
  void notifyReportSubmitter({
    reportId,
    title: decision === "approved" ? "Report approved" : "Report denied",
    body: `${cleanText(report.project_name, 80)} was ${decision}.`,
  }).catch((notifyError) => {
    console.warn("[reports] submitter review notification failed", notifyError);
  });
}
