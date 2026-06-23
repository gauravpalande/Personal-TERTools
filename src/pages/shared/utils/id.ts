// pages/shared/utils/id.ts
const RANDOM_ID_BYTES = 16;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Creates a collision-resistant client-side identifier for optimistic UI rows.
 *
 * Prefer Web Crypto when available. The timestamp fallback is retained only for
 * older runtimes where `crypto.getRandomValues` is unavailable.
 */
export function cryptoRandomId(): string {
  const webCrypto = globalThis.crypto;

  if (webCrypto?.getRandomValues) {
    const bytes = new Uint8Array(RANDOM_ID_BYTES);
    webCrypto.getRandomValues(bytes);
    return bytesToHex(bytes);
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
