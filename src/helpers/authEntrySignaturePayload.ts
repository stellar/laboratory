import {
  authorizeEntry,
  buildAuthorizationEntryPreimage,
  hash,
  inspectAuthEntry,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";

import { isAddressAuthEntry, isSignedAuthEntry } from "@/helpers/sorobanAuthUtils";

/**
 * The payload the signer of an auth entry has to sign: the 32-byte hash of
 * the entry's `HashIdPreimage`, which is what `__check_auth` receives as
 * `signature_payload`.
 */
export type AuthEntrySignaturePayload = {
  /** The 32-byte hash, hex encoded. */
  hash: string;
  /** The preimage the hash was computed from, base64 encoded. */
  preimage: string;
  /** The ledger sequence the signature stays valid until. */
  validUntilLedgerSeq: number;
};

/**
 * Computes the payload an auth entry has to be signed for.
 *
 * The hash covers the expiration ledger, so changing it invalidates every
 * signature made for the payload.
 *
 * @param entry - The auth entry to compute the payload for
 * @param validUntilLedgerSeq - The ledger sequence the signature is valid for
 * @param networkPassphrase - The passphrase of the network to sign for
 */
export const getAuthEntrySignaturePayload = ({
  entry,
  validUntilLedgerSeq,
  networkPassphrase,
}: {
  entry: xdr.SorobanAuthorizationEntry;
  validUntilLedgerSeq: number;
  networkPassphrase: string;
}): AuthEntrySignaturePayload => {
  const preimage = buildAuthorizationEntryPreimage(
    entry,
    validUntilLedgerSeq,
    networkPassphrase,
  );

  return {
    hash: Buffer.from(hash(preimage.toXdr())).toString("hex"),
    preimage: preimage.toXDR("base64"),
    validUntilLedgerSeq,
  };
};

/**
 * Parses a pasted value as a whole signed auth entry.
 *
 * @param value - The base64 XDR to parse
 * @returns The signed entry, or null when the value isn't one
 */
const parseSignedEntry = (
  value: string,
): xdr.SorobanAuthorizationEntry | null => {
  try {
    const entry = xdr.SorobanAuthorizationEntry.fromXDR(value, "base64");

    return isAddressAuthEntry(entry) && isSignedAuthEntry(entry) ? entry : null;
  } catch {
    return null;
  }
};

/**
 * Writes a signature produced outside Lab into an auth entry.
 *
 * The pasted value can be:
 * - a whole signed `SorobanAuthorizationEntry` (base64 XDR), which is taken
 *   as it is,
 * - a signature `ScVal` (base64 XDR) for a contract account, whose shape the
 *   contract defines — `scvBytes` for the ML-DSA Account example, a map for
 *   OpenZeppelin smart accounts and passkey wallets, or
 * - a raw Ed25519 signature (base64) for a `G...` account.
 *
 * A `G...` signature is handed back as bare bytes, so the SDK verifies it
 * locally and rejects a wrong key or a wrong expiration. A contract account's
 * `ScVal` skips every local check — `signatureScVal` is written as it is —
 * so Validate (an enforce-mode simulation) is the only safety net.
 *
 * @param entry - The auth entry to sign
 * @param signature - The pasted signature
 * @param validUntilLedgerSeq - The ledger sequence the signature is valid for
 * @param networkPassphrase - The passphrase of the network to sign for
 * @returns The signed auth entry
 */
export const applyExternalSignature = async ({
  entry,
  signature,
  validUntilLedgerSeq,
  networkPassphrase,
}: {
  entry: xdr.SorobanAuthorizationEntry;
  signature: string;
  validUntilLedgerSeq: number;
  networkPassphrase: string;
}): Promise<xdr.SorobanAuthorizationEntry> => {
  const trimmed = signature.trim();

  if (!trimmed) {
    throw new Error("Enter a signature to apply.");
  }

  const signedEntry = parseSignedEntry(trimmed);

  if (signedEntry) {
    return signedEntry;
  }

  const { address } = inspectAuthEntry(entry);
  const isContractAddress = Boolean(
    address && StrKey.isValidContract(address),
  );

  if (isContractAddress) {
    let signatureScVal: xdr.ScVal;

    try {
      signatureScVal = xdr.ScVal.fromXDR(trimmed, "base64");
    } catch {
      throw new Error(
        "The signature is neither a signed authorization entry nor a base64 encoded ScVal.",
      );
    }

    return authorizeEntry(
      entry,
      async () => ({ signatureScVal }),
      validUntilLedgerSeq,
      networkPassphrase,
    );
  }

  return authorizeEntry(
    entry,
    async () => new Uint8Array(Buffer.from(trimmed, "base64")),
    validUntilLedgerSeq,
    networkPassphrase,
  );
};
