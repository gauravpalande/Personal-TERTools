/** Project Management owner section used to group PNL rows. */
export interface PmSection {
  id: string;
  owner_email: string;
  owner_name: string;
  created_at: string;
}

/** Editable PNL row shown in the PM page financial table. */
export interface PmPnlRow {
  id: string;
  section_id: string;
  row_order: number;
  job_number: string | null;
  job_name: string | null;
  contract_amount: number | null;
  materials: number | null;
  labor: number | null;
  equipment: number | null;
  trucking: number | null;
  subcontract: number | null;
  other: number | null;
  cors_amount: number | null;
  job_cost_totals: number | null;
  created_at: string;
  updated_at: string;
}
