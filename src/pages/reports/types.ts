export type ReportProject = {
  id: string;
  name: string;
};

export type ReportEquipment = {
  id: string;
  project_id: string | null;
  label: string;
  eqpt_no?: string | null;
  make?: string | null;
  model?: string | null;
  category_name?: string | null;
};

export type EquipmentReport = {
  id: string;
  project_id: string;
  project_name: string;
  equipment_id: string | null;
  equipment_label: string | null;
  severity: number;
  issue_description: string;
  status: "pending" | "approved" | "denied" | "done";
  is_archived?: boolean | null;
  archived_at?: string | null;
  submitted_by_user_id?: string | null;
  submitted_by_email: string | null;
  submitted_at: string;
  done_by_email?: string | null;
  done_at?: string | null;
};

export type ReportComment = {
  id: string;
  report_id?: string;
  comment_text: string;
  created_by_email: string | null;
  created_at: string;
};
