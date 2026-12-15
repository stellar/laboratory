import { StrKey } from "@stellar/stellar-sdk";

import { muxedAccount } from "@/helpers/muxedAccount";

/**
 * Splits a contract ID input into the contract to load and, for a CAP-84
 * muxed contract (W...) address, its muxed ID.
 *
 * A muxed contract has no on-chain data of its own: its data belongs to its
 * base contract (C...). Any other value is returned as is, so it can be
 * validated as a contract ID.
 *
 * @param value - A contract (C...) or muxed contract (W...) address
 * @returns The contract ID to load and the muxed ID (`null` for C...)
 */
export const parseContractIdInput = (
  value: string,
): { contractId: string; muxedId: string | null } => {
  if (StrKey.isValidMuxedContract(value)) {
    const { baseAddress, id } = muxedAccount.parse({ muxedAddress: value });

    if (baseAddress && id) {
      return { contractId: baseAddress, muxedId: id };
    }
  }

  return { contractId: value, muxedId: null };
};
