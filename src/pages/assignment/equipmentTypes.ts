/**
 * Equipment inventory row shown and assigned from the Assignments page.
 *
 * Nullable fields mirror optional database values so forms can distinguish
 * between "unknown" and an intentionally empty string.
 */
export interface Equipment {
  id: string;
  category_id: string | null;
  category_name: string | null;
  eqpt_no: string | null;
  sage_no: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  model_number: string | null;
  license: string | null;
  serial_number: string | null;
  vin: string | null;
  ein: string | null;
  engine_tier: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  insured_amount: number | null;
  purchased_from: string | null;
  teletrac: string | null;
  dashcams: string | null;
  crew: string | null;
  location: string | null;
  notes: string | null;
  project_id: string | null;
  project_name: string | null;
  project_capacity: number | null;
  project_description: string | null;
}
