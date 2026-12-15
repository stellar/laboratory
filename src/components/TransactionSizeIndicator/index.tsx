"use client";

import { Text } from "@stellar/design-system";

import { Box } from "@/components/layout/Box";

import { formatNumber } from "@/helpers/formatNumber";
import { getBase64ByteLength } from "@/helpers/getBase64ByteLength";

import { useBackendNetworkLimits } from "@/query/external/useBackendNetworkLimits";
import { useStore } from "@/store/useStore";

import "./styles.scss";

/** Above this share of the limit, the transaction is flagged as a warning. */
const WARNING_THRESHOLD = 0.8;

/**
 * Shows the size of a transaction envelope against the network's transaction
 * size limit.
 *
 * ML-DSA signatures are far larger than Ed25519 ones, so the size of a
 * transaction matters when a post-quantum signer is involved: 15 ML-DSA-87
 * signers come to about 109 KB against the 132 KB limit.
 */
export const TransactionSizeIndicator = ({ xdr }: { xdr: string }) => {
  const { network } = useStore();
  const { data: networkLimitsData } = useBackendNetworkLimits({
    networkId: network.id,
    rpcUrl: network.rpcUrl,
  });

  const size = getBase64ByteLength(xdr);
  const limit = networkLimitsData?.limits?.tx_max_size_bytes;

  if (!size || !limit) {
    return null;
  }

  const usage = size / limit;
  const isWarning = usage >= WARNING_THRESHOLD;

  return (
    <Box
      gap="xs"
      direction="row"
      align="center"
      addlClassName="TransactionSizeIndicator"
    >
      <Text as="div" size="xs" weight="medium">
        Transaction size
      </Text>
      <div className="TransactionSizeIndicator__value" data-is-warning={isWarning}>
        {`${formatNumber(size)} bytes of ${formatNumber(limit)} bytes (${Math.round(
          usage * 100,
        )}%)`}
      </div>
    </Box>
  );
};
