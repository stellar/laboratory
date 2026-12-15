import { SdsLink } from "@/components/SdsLink";

import { buildContractExplorerHref } from "@/helpers/buildContractExplorerHref";
import {
  getStellarAddressLink,
  getStellarAddressType,
} from "@/helpers/getStellarAddressLink";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";
import { trackEvent, TrackingEvent } from "@/metrics/tracking";

import { NetworkType } from "@/types/types";

/** The part of Lab an address link is shown in, for analytics */
export type StellarAddressLinkSource =
  | "import: operations"
  | "dashboard: operations"
  | "dashboard: events"
  | "dashboard: call stack"
  | "contract explorer: storage";

/**
 * A shortened Stellar address that links to Contract Explorer (contracts,
 * including muxed W... contracts) or Stellar Expert (accounts).
 *
 * A click is tracked with the address type and the `source`, so we can see
 * how often each kind of address (e.g. CAP-84 W...) is followed, and where.
 */
export const StellarAddressLink = ({
  value,
  networkId,
  source,
}: {
  value: string;
  networkId: NetworkType;
  source: StellarAddressLinkSource;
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
      onClick={() => {
        trackEvent(TrackingEvent.ADDRESS_LINK_CLICK, {
          type: getStellarAddressType(value),
          source,
        });
      }}
    >
      {label}
    </SdsLink>
  );
};
