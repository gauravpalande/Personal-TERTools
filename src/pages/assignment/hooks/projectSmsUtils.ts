const US_COUNTRY_CODE = "1";
const US_LOCAL_DIGIT_COUNT = 10;
const US_COUNTRY_DIGIT_COUNT = 11;
const INTERNATIONAL_PHONE_PATTERN = /^\+[\d\s().-]+$/;

/**
 * Normalizes a user-entered phone number into an E.164-ish US number.
 *
 * The SMS edge function expects dialable phone numbers. We accept common
 * formats such as `(555) 123-4567`, `555-123-4567`, and `1 555 123 4567`,
 * while rejecting incomplete values that cannot be normalized safely.
 */
export function normalizeUsPhone(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const digits = trimmed.replace(/\D/g, "");

  if (digits.length === US_LOCAL_DIGIT_COUNT) {
    return `+${US_COUNTRY_CODE}${digits}`;
  }

  if (
    digits.length === US_COUNTRY_DIGIT_COUNT &&
    digits.startsWith(US_COUNTRY_CODE)
  ) {
    return `+${digits}`;
  }

  if (
    INTERNATIONAL_PHONE_PATTERN.test(trimmed) &&
    digits.length >= US_LOCAL_DIGIT_COUNT
  ) {
    return `+${digits}`;
  }

  return null;
}
