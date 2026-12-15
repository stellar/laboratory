import { StrKey } from "@stellar/stellar-sdk";

import { getStellarExpertNetwork } from "@/helpers/getStellarExpertNetwork";
import { STELLAR_EXPERT } from "@/constants/settings";

import { NetworkType } from "@/types/types";

export type StellarAddressLink =
  | { type: "contract"; contractId: string }
  | { type: "account"; href: string }
  | null;

/**
 * Decides where a Stellar address (G..., M..., C... or CAP-84 W...) links to.
 *
 * Contracts open in Contract Explorer. A muxed contract (W...) is passed as
 * is: Contract Explorer loads its base contract (C...) and shows its muxed
 * ID. Accounts open on Stellar Expert, which doesn't cover Futurenet or
 * custom networks.
 *
 * @param value - The address
 * @param networkId - The current network
 * @returns The link target, or `null` when there is nowhere to link
 */
export const getStellarAddressLink = (
  value: string,
  networkId: NetworkType,
): StellarAddressLink => {
  if (StrKey.isValidContract(value) || StrKey.isValidMuxedContract(value)) {
    return { type: "contract", contractId: value };
  }

  const seNetwork = getStellarExpertNetwork(networkId);

  return seNetwork
    ? {
        type: "account",
        href: `${STELLAR_EXPERT}/${seNetwork}/account/${value}`,
      }
    : null;
};

export type StellarAddressType =
  | "contract"
  | "muxed contract"
  | "account"
  | "muxed account";

/**
 * Names the kind of a Stellar address, for analytics.
 *
 * @param value - The address (G..., M..., C... or CAP-84 W...)
 * @returns The address kind. Anything that isn't a contract or a muxed
 * account counts as an account, as `getStellarAddressLink` links it as one.
 */
export const getStellarAddressType = (value: string): StellarAddressType => {
  if (StrKey.isValidMuxedContract(value)) {
    return "muxed contract";
  }

  if (StrKey.isValidContract(value)) {
    return "contract";
  }

  if (StrKey.isValidMed25519PublicKey(value)) {
    return "muxed account";
  }

  return "account";
};
