import { StrKey } from "@stellar/stellar-sdk";

export type SignerHashType = "sha256Hash" | "preAuthTx";

const HASH_BYTE_LENGTH = 32;

/**
 * Reads the 32-byte hash of a `sha256Hash` or `preAuthTx` signer.
 *
 * The hash can be entered in any of the encodings Stellar tools show it in:
 * - hexadecimal (64 characters)
 * - base64 (44 characters)
 * - StrKey, as defined in SEP-23: `X…` for a sha256 hash and `T…` for a
 *   pre-authorized transaction hash
 *
 * @param type - The signer type
 * @param value - The hash, in one of the encodings above
 * @returns The 32-byte hash, or null when the value isn't a valid hash for
 * the signer type
 */
export const parseSignerHash = (
  type: SignerHashType,
  value: string,
): Buffer | null => {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (/^[0-9a-f]{64}$/i.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  const strKey = decodeStrKey(type, trimmed);

  if (strKey) {
    return strKey;
  }

  if (/^[A-Za-z0-9+/]{43}=$/.test(trimmed)) {
    const decoded = Buffer.from(trimmed, "base64");

    if (
      decoded.length === HASH_BYTE_LENGTH &&
      decoded.toString("base64") === trimmed
    ) {
      return decoded;
    }
  }

  return null;
};

/**
 * Decodes a signer hash StrKey of the given signer type.
 *
 * @param type - The signer type
 * @param value - The StrKey to decode
 * @returns The 32-byte hash, or null when the value isn't a valid StrKey of
 * the signer type
 */
const decodeStrKey = (type: SignerHashType, value: string): Buffer | null => {
  const prefix = type === "preAuthTx" ? "T" : "X";

  if (!value.startsWith(prefix)) {
    return null;
  }

  try {
    const decoded =
      type === "preAuthTx"
        ? StrKey.decodePreAuthTx(value)
        : StrKey.decodeSha256Hash(value);

    return decoded.length === HASH_BYTE_LENGTH ? Buffer.from(decoded) : null;
  } catch {
    return null;
  }
};

/**
 * Describes the encodings a signer hash field accepts.
 *
 * @param type - The signer type
 * @returns A short description of the accepted encodings
 */
export const getSignerHashFormatHint = (type: SignerHashType) =>
  `Accepts a 32-byte hash in hexadecimal (64 characters), base64 or StrKey (${type === "preAuthTx" ? "T…" : "X…"}) format.`;
