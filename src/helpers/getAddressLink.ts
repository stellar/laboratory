import { extractBaseAddress, StrKey } from "@stellar/stellar-sdk";

import { STELLAR_EXPERT } from "@/constants/settings";
import { NetworkType } from "@/types/types";
import { getContractIdError } from "@/validate/methods/getContractIdError";

import { buildContractExplorerHref } from "./buildContractExplorerHref";
import { getStellarExpertNetwork } from "./getStellarExpertNetwork";

// The explorer link for an address: contracts go to the contract explorer
// (a muxed contract by its base contract address), accounts to Stellar
// Expert. Null on networks with no Stellar Expert page.
export const getAddressLink = (
  value: string,
  networkId: NetworkType,
): { href: string; isContract: boolean } | null => {
  const seNetwork = getStellarExpertNetwork(networkId);
  if (!seNetwork) {
    return null;
  }

  const isMuxedContract = StrKey.isValidMuxedContract(value);
  const isContract = isMuxedContract || !getContractIdError(value);

  return {
    href: isContract
      ? buildContractExplorerHref(
          isMuxedContract ? extractBaseAddress(value) : value,
        )
      : `${STELLAR_EXPERT}/${seNetwork}/account/${value}`,
    isContract,
  };
};
