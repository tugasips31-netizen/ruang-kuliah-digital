import { createHash, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Access codes are the only sign-in secret. They are stored as a salted
 * SHA-256 hash (never plaintext). Admin can set a code manually or generate one.
 * Legacy generated format (XXXX-XXXX-XXXX, 12 chars) remains accepted.
 */
const CODE_PEPPER =
  process.env.ACCESS_CODE_PEPPER ??
  process.env.REGISTRATION_CODE_PEPPER ??
  "rkd-dev-access-code-pepper-change-me";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
const CODE_GROUPS = 3;
const GROUP_SIZE = 4;
export const ACCESS_CODE_LENGTH = CODE_GROUPS * GROUP_SIZE;
export const ACCESS_CODE_MIN = 6;
export const ACCESS_CODE_MAX = 32;

/** Normalize input. Supports legacy XXXX-XXXX-XXXX and manual 6-32 alphanum codes. */
export function normalizeAccessCode(input: string): string | null {
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) return null;
  const raw = trimmed.replace(/[^A-Z0-9]/g, "");
  // Legacy generated code (backward compatible)
  if (raw.length === ACCESS_CODE_LENGTH && [...raw].every((c) => ALPHABET.includes(c))) {
    const groups: string[] = [];
    for (let i = 0; i < CODE_GROUPS; i += 1) {
      groups.push(raw.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE));
    }
    return groups.join("-");
  }
  // Manual code set by admin
  if (raw.length < ACCESS_CODE_MIN || raw.length > ACCESS_CODE_MAX) return null;
  if (!/^[A-Z0-9]+$/.test(raw)) return null;
  return raw;
}

export function hashAccessCode(normalized: string): string {
  return createHash("sha256")
    .update(`${CODE_PEPPER}:${normalized}`)
    .digest("hex");
}

/** Mask almost the whole code; only the first and last character remain. */
export function accessCodeHint(normalized: string): string {
  if (normalized.includes("-")) {
    return normalized
      .split("-")
      .map((part, index, parts) => {
        if (!part) return "•";
        if (index === 0) return `${part[0]}${"•".repeat(part.length - 1)}`;
        if (index === parts.length - 1) return `${"•".repeat(part.length - 1)}${part[part.length - 1]}`;
        return "•".repeat(part.length);
      })
      .join("-");
  }
  if (normalized.length <= 2) return "••";
  return `${normalized[0]}${"•".repeat(Math.max(2, normalized.length - 2))}${normalized[normalized.length - 1]}`;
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

/** Build a stored code object from an admin-typed manual code. */
export function manualAccessCode(input: string): GeneratedAccessCode | null {
  const normalized = normalizeAccessCode(input);
  if (!normalized) return null;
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
