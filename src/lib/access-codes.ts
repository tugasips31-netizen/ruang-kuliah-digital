import { createHash, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Access codes are the only way a user signs in. They are generated on the
 * server, shown to the admin once, and stored as a salted SHA-256 hash. The
 * code itself is reusable until an admin resets or disables it.
 *
 * Set ACCESS_CODE_PEPPER (falls back to REGISTRATION_CODE_PEPPER) in
 * production so a leaked database cannot be brute-forced offline.
 */
const CODE_PEPPER =
  process.env.ACCESS_CODE_PEPPER ??
  process.env.REGISTRATION_CODE_PEPPER ??
  "rkd-dev-access-code-pepper-change-me";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
const CODE_GROUPS = 3;
const GROUP_SIZE = 4;
export const ACCESS_CODE_LENGTH = CODE_GROUPS * GROUP_SIZE;

/** Normalize free-form input into the canonical XXXX-XXXX-XXXX form. */
export function normalizeAccessCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length !== ACCESS_CODE_LENGTH) return null;
  for (const char of raw) {
    if (!ALPHABET.includes(char)) return null;
  }
  const groups: string[] = [];
  for (let i = 0; i < CODE_GROUPS; i += 1) {
    groups.push(raw.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE));
  }
  return groups.join("-");
}

export function hashAccessCode(normalized: string): string {
  return createHash("sha256")
    .update(`${CODE_PEPPER}:${normalized}`)
    .digest("hex");
}

export function accessCodeHint(normalized: string): string {
  const parts = normalized.split("-");
  return `${parts[0]}-••••-${parts[2]}`;
}

export type GeneratedAccessCode = {
  raw: string;
  normalized: string;
  hash: string;
  hint: string;
};

export function generateAccessCode(): GeneratedAccessCode {
  let raw = "";
  for (let i = 0; i < ACCESS_CODE_LENGTH; i += 1) {
    raw += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  const groups = [
    raw.slice(0, GROUP_SIZE),
    raw.slice(GROUP_SIZE, GROUP_SIZE * 2),
    raw.slice(GROUP_SIZE * 2),
  ];
  const normalized = groups.join("-");
  return {
    raw: normalized,
    normalized,
    hash: hashAccessCode(normalized),
    hint: accessCodeHint(normalized),
  };
}

/** Constant-time comparison of a user supplied code against a stored hash. */
export function verifyAccessCode(input: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const normalized = normalizeAccessCode(input);
  if (!normalized) return false;
  const candidate = Buffer.from(hashAccessCode(normalized), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}
