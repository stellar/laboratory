import { SdsLink } from "@/components/SdsLink";
import { getStellarAddressLink } from "@/helpers/getStellarAddressLink";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

import { NetworkType } from "@/types/types";

export const renderStellarAddress = ({
  value,
  networkId,
}: {
  value: string;
  networkId: NetworkType;
}) => {
  const link = getStellarAddressLink({ value, networkId });

  if (link) {
    return (
      <SdsLink {...link} variant="secondary" isUnderline title={value}>
        {shortenStellarAddress(value)}
      </SdsLink>
    );
  }

  return shortenStellarAddress(value);
};
