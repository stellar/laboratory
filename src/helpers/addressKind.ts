import { StrKey } from "@stellar/stellar-sdk";

import { getContractIdError } from "@/validate/methods/getContractIdError";

/**
 * The kinds of Stellar address Lab knows how to render.
 */
export enum AddressKind {
  /** A classic account (G...) or a contract account (C... addressed account). */
  Account = "account",
  /** A smart contract (C...). */
  Contract = "contract",
  /** A CAP-84 muxed contract (W...) pointing at a base contract (C...). */
  MuxedContract = "muxedContract",
}

/**
 * Classifies a Stellar address so renderers can pick the right link target.
 *
 * A CAP-84 muxed contract (W...) is checked first because it is not a valid
 * contract ID on its own: it has to be resolved to its base contract (C...)
 * before it can be looked up in the Contract Explorer.
 *
 * @param value the address to classify
 * @returns the kind of address `value` is
 */
export const getAddressKind = (value: string): AddressKind => {
  if (StrKey.isValidMuxedContract(value)) {
    return AddressKind.MuxedContract;
  }

  if (!getContractIdError(value)) {
    return AddressKind.Contract;
  }

  return AddressKind.Account;
};
