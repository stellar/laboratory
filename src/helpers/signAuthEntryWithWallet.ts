import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit";
import { authorizeEntry, inspectAuthEntry, xdr } from "@stellar/stellar-sdk";

/**
 * Signs a Soroban auth entry with the connected wallet.
 *
 * The wallet signs the entry's hash preimage and returns a raw Ed25519
 * signature over it — not a signed entry. The signature is handed back to
 * `authorizeEntry`, which puts it into the entry's credentials and verifies
 * it against the entry's address.
 *
 * @param entry - The auth entry to sign
 * @param validUntilLedgerSeq - The ledger sequence the signature is valid for
 * @param networkPassphrase - The passphrase of the network to sign for
 * @returns The signed auth entry
 */
export const signAuthEntryWithWallet = async ({
  entry,
  validUntilLedgerSeq,
  networkPassphrase,
}: {
  entry: xdr.SorobanAuthorizationEntry;
  validUntilLedgerSeq: number;
  networkPassphrase: string;
}): Promise<xdr.SorobanAuthorizationEntry> => {
  const { address } = inspectAuthEntry(entry);

  if (!address) {
    throw new Error("The authorization entry has no address to sign for.");
  }

  return authorizeEntry(
    entry,
    async (preimage) => {
      const { signedAuthEntry } = await StellarWalletsKit.signAuthEntry(
        preimage.toXDR("base64"),
        { address, networkPassphrase },
      );

      return new Uint8Array(Buffer.from(signedAuthEntry, "base64"));
    },
    validUntilLedgerSeq,
    networkPassphrase,
  );
};
