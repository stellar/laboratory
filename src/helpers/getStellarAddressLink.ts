import { extractBaseAddress, StrKey } from "@stellar/stellar-sdk";

import { STELLAR_EXPERT } from "@/constants/settings";
import { buildContractExplorerHref } from "@/helpers/buildContractExplorerHref";
import { getStellarExpertNetwork } from "@/helpers/getStellarExpertNetwork";
import { getContractIdError } from "@/validate/methods/getContractIdError";

import { NetworkType } from "@/types/types";

export const isContractAddress = (value: string) =>
  StrKey.isValidMuxedContract(value) || !getContractIdError(value);

export const getStellarAddressLink = ({
  value,
  networkId,
}: {
  value: string;
  networkId: NetworkType;
}): { href: string; target?: "_blank" } | null => {
  if (isContractAddress(value)) {
    const isMuxedContract = StrKey.isValidMuxedContract(value);

    return {
      href: buildContractExplorerHref(
        isMuxedContract ? extractBaseAddress(value) : value,
      ),
      target: "_blank",
    };
  }

  const seNetwork = getStellarExpertNetwork(networkId);

  return seNetwork
    ? { href: `${STELLAR_EXPERT}/${seNetwork}/account/${value}` }
    : null;
};
