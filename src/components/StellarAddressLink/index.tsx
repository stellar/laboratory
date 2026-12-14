import { SdsLink } from "@/components/SdsLink";

import { buildContractExplorerHref } from "@/helpers/buildContractExplorerHref";
import { getStellarAddressLink } from "@/helpers/getStellarAddressLink";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

import { NetworkType } from "@/types/types";

/**
 * A shortened Stellar address that links to Contract Explorer (contracts,
 * including muxed W... contracts) or Stellar Expert (accounts).
 */
export const StellarAddressLink = ({
  value,
  networkId,
}: {
  value: string;
  networkId: NetworkType;
}) => {
  const link = getStellarAddressLink(value, networkId);
  const label = shortenStellarAddress(value);

  if (!link) {
    return <span title={value}>{label}</span>;
  }

  return (
    <SdsLink
      variant="secondary"
      isUnderline
      title={value}
      {...(link.type === "contract"
        ? {
            href: buildContractExplorerHref(link.contractId),
            target: "_blank",
          }
        : { href: link.href })}
    >
      {label}
    </SdsLink>
  );
};
