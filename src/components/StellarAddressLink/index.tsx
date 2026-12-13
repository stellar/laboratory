import { extractBaseAddress } from "@stellar/stellar-sdk";

import { SdsLink } from "@/components/SdsLink";

import { AddressKind, getAddressKind } from "@/helpers/addressKind";
import { buildContractExplorerHref } from "@/helpers/buildContractExplorerHref";
import { getStellarExpertNetwork } from "@/helpers/getStellarExpertNetwork";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

import { STELLAR_EXPERT } from "@/constants/settings";
import { NetworkType } from "@/types/types";

/**
 * Renders a Stellar address as a link to the place where it can be explored.
 *
 * Contracts (including CAP-84 muxed contracts, W...) open in the Contract
 * Explorer, using the base contract address (C...) for muxed contracts.
 * Accounts (G...) open in Stellar Expert when the network is supported by it.
 *
 * This is the single place where the link target for an address is decided, so
 * the various renderers cannot drift apart.
 */
export const StellarAddressLink = ({
  value,
  networkId,
  title,
}: {
  value: string;
  networkId: NetworkType;
  title?: string;
}) => {
  const kind = getAddressKind(value);

  if (kind !== AddressKind.Account) {
    const contractId =
      kind === AddressKind.MuxedContract ? extractBaseAddress(value) : value;

    return (
      <SdsLink
        href={buildContractExplorerHref(contractId)}
        target="_blank"
        variant="secondary"
        isUnderline
        {...(title ? { title } : {})}
      >
        {shortenStellarAddress(value)}
      </SdsLink>
    );
  }

  const seNetwork = getStellarExpertNetwork(networkId);

  if (seNetwork) {
    return (
      <SdsLink
        href={`${STELLAR_EXPERT}/${seNetwork}/account/${value}`}
        variant="secondary"
        isUnderline
        {...(title ? { title } : {})}
      >
        {shortenStellarAddress(value)}
      </SdsLink>
    );
  }

  return <>{shortenStellarAddress(value)}</>;
};
