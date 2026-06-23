/**
 * Lightweight project data used by page-level selectors and schedule cards.
 *
 * Keep this contract small: it is passed through several UI pages and should
 * not grow into a full database row unless every consumer needs the field.
 */
export interface ProjectLite {
  id: string;
  name: string;
  capacity?: number | null;
  description?: string | null;
  paving_color_hex?: string | null;
  is_archived?: boolean;
}
