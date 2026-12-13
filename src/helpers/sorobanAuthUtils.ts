import {
  FeeBumpTransaction,
  inspectAuthEntry,
  Keypair,
  Transaction,
  xdr,
} from "@stellar/stellar-sdk";

type SimulationResponse = Record<string, any>;

/**
 * Credential types that bind to an address and therefore require an explicit
 * authorization signature (via `authorizeEntry`), as opposed to source-account
 * credentials, which are covered by the transaction envelope signature.
 *
 * Covers the legacy `SOROBAN_CREDENTIALS_ADDRESS` plus the CAP-71 (protocol 27)
 * additions: `SOROBAN_CREDENTIALS_ADDRESS_V2` and
 * `SOROBAN_CREDENTIALS_ADDRESS_WITH_DELEGATES`.
 */
const ADDRESS_CREDENTIAL_TYPE_NAMES = new Set([
  "sorobanCredentialsAddress",
  "sorobanCredentialsAddressV2",
  "sorobanCredentialsAddressWithDelegates",
]);

/**
 * Returns true if the entry's credentials require an address signature.
 *
 * Only `SOROBAN_CREDENTIALS_SOURCE_ACCOUNT` entries return false — those are
 * authorized by the transaction envelope signature and need no separate auth
 * signature.
 */
export const isAddressAuthEntry = (
  entry: xdr.SorobanAuthorizationEntry,
): boolean => ADDRESS_CREDENTIAL_TYPE_NAMES.has(entry.credentials.type);

/**
 * Returns true when the auth entry already carries a signature.
 *
 * An entry can be signed outside Lab — by another tool, a wallet's
 * `signAuthEntry`, or a custom account signer such as ML-DSA, a passkey or a
 * smart account. Such an entry is signed and must not be offered for signing
 * again.
 *
 * "Signed" here only means a signature is present, not that it is valid. The
 * network remains the final judge.
 *
 * @param entry - The auth entry to inspect
 * @returns True when every signer node of the entry carries a signature
 */
export const isSignedAuthEntry = (
  entry: xdr.SorobanAuthorizationEntry,
): boolean => {
  try {
    return inspectAuthEntry(entry).signed;
  } catch {
    // An entry with a credential type Lab doesn't know about can't be
    // inspected — treat it as unsigned rather than blocking the flow.
    return false;
  }
};

/**
 * Returns the auth entries carried by a transaction.
 *
 * Only `invoke_host_function` operations carry auth entries.
 *
 * @param tx - The parsed transaction or fee-bump transaction
 * @returns The auth entries of the transaction, empty when it carries none
 */
export const getAuthEntriesFromTransaction = (
  tx: Transaction | FeeBumpTransaction,
): xdr.SorobanAuthorizationEntry[] => {
  try {
    const inner =
      tx instanceof FeeBumpTransaction ? tx.innerTransaction : tx;
    const envelope = xdr.expectUnionVariant(
      inner.toEnvelope(),
      "envelopeTypeTx",
    );

    const entries: xdr.SorobanAuthorizationEntry[] = [];

    for (const op of envelope.v1.tx.operations) {
      if (op.body.type === "invokeHostFunction") {
        entries.push(...op.body.invokeHostFunctionOp.auth);
      }
    }

    return entries;
  } catch {
    return [];
  }
};

/**
 * Returns the indices of the auth entries that were already signed before Lab
 * touched them.
 *
 * Lab keeps the entry it received in `authEntriesXdr` and stores the signed
 * version in `signedAuthEntriesXdr`. An entry Lab signed itself therefore
 * differs from the one it received, while an entry that came in signed is
 * identical to both.
 *
 * @param authEntriesXdr - The auth entries Lab received
 * @param signedAuthEntriesXdr - The signed auth entries, indexed like the
 * entries Lab received
 * @returns The indices of the entries that were signed outside Lab
 */
export const getImportedSignedEntryIndices = ({
  authEntriesXdr,
  signedAuthEntriesXdr,
}: {
  authEntriesXdr: string[];
  signedAuthEntriesXdr: string[];
}): number[] => {
  const indices: number[] = [];

  for (let i = 0; i < authEntriesXdr.length; i++) {
    const signed = signedAuthEntriesXdr[i];

    if (!signed || signed !== authEntriesXdr[i]) {
      continue;
    }

    try {
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(
        authEntriesXdr[i],
        "base64",
      );

      if (isAddressAuthEntry(entry) && isSignedAuthEntry(entry)) {
        indices.push(i);
      }
    } catch {
      // An entry that can't be parsed can't be signed either.
    }
  }

  return indices;
};

/**
 * Returns true when the secret key belongs to the address an auth entry has
 * to be signed for.
 *
 * Every entry is signed for its own address, so one key can't sign an entry
 * that belongs to another account.
 *
 * @param secretKey - The secret key to check
 * @param address - The address the entry has to be signed for
 */
export const secretKeyMatchesAddress = (
  secretKey: string,
  address: string | null,
): boolean => {
  if (!address) {
    return false;
  }

  try {
    return Keypair.fromSecret(secretKey).publicKey() === address;
  } catch {
    return false;
  }
};

/**
 * Extracts auth entries from the simulation response.
 * Auth entries live in result.results[].auth[] in the RPC response.
 */
export const extractAuthEntries = (
  responseData: SimulationResponse,
): string[] => {
  const authEntries: string[] = [];
  const results = responseData?.result?.results as
    | Array<{ auth?: string[] }>
    | undefined;

  if (Array.isArray(results)) {
    for (const r of results) {
      if (Array.isArray(r.auth)) {
        authEntries.push(...r.auth);
      }
    }
  }

  return authEntries;
};

/**
 * Replaces the auth entries on every `invokeHostFunction` operation with signed
 * versions, returning the base64 transaction envelope XDR.
 *
 * Operates on the envelope from `toEnvelope()`, which is a fresh copy, so the
 * source transaction is left untouched. For a fee-bump transaction the auth
 * entries belong to the inner transaction.
 */
export const replaceAuthEntries = (
  transaction: Transaction | FeeBumpTransaction,
  signedEntriesXdr: string[],
): string => {
  const envelope = transaction.toEnvelope();

  // A fee-bump transaction carries its operations in the inner transaction.
  const isFeeBump = envelope.type === "envelopeTypeTxFeeBump";

  const txEnvelope = isFeeBump
    ? envelope.feeBump.tx.innerTx.v1
    : xdr.expectUnionVariant(envelope, "envelopeTypeTx").v1;

  const signedAuth = signedEntriesXdr.map((entryBase64) =>
    xdr.SorobanAuthorizationEntry.fromXdr(entryBase64, "base64"),
  );

  for (const op of txEnvelope.tx.operations) {
    if (op.body.type === "invokeHostFunction") {
      const ihf = op.body.invokeHostFunctionOp;
      // `auth` is readonly-typed but the array itself is live, and `envelope`
      // is the object serialized below — so replacing the contents in place is
      // what lands the signed entries in the XDR. Assigning to `ihf.auth`, or
      // reassigning a copy, would silently drop them.
      ihf.auth.splice(0, ihf.auth.length, ...signedAuth);
    }
  }

  return envelope.toXdr("base64");
};
