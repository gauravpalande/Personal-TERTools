import { PAVING_LOG_ACTIONS, type PavingLogAction } from "./types";

const FALLBACK_LOG_ACTION: PavingLogAction = "MOVE";
const PAVING_LOG_ACTION_SET = new Set<string>(PAVING_LOG_ACTIONS);

/**
 * Normalizes untrusted database action values before they reach the UI.
 *
 * Unknown values are intentionally coerced to MOVE so unexpected strings are
 * displayed as inert text instead of being trusted as application states.
 */
export function normalizePavingLogAction(raw: unknown): PavingLogAction {
  const action = String(raw ?? "").toUpperCase().trim();
  return PAVING_LOG_ACTION_SET.has(action)
    ? (action as PavingLogAction)
    : FALLBACK_LOG_ACTION;
}
