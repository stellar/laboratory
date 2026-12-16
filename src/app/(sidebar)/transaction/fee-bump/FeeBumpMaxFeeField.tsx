"use client";

import { Input } from "@stellar/design-system";

import { PageCard } from "@/components/layout/PageCard";

import { getFeeBumpFees } from "@/helpers/getFeeBumpFees";
import { stroopsToLumens } from "@/helpers/stroopsToLumens";

const formatStroops = (stroops: string) =>
  `${stroops} stroops (${stroopsToLumens(stroops)} XLM)`;

/**
 * Card with a read-only field showing the fee the fee bump transaction
 * commits its fee-paying account to, read from the built envelope. For a
 * Soroban inner transaction, the note says how much of it is the inner
 * transaction's resource fee. Renders nothing when the XDR is not a fee bump
 * transaction.
 *
 * @param xdr - Base64 encoded fee bump transaction envelope.
 * @param networkPassphrase - Passphrase of the network the envelope is for.
 */
export const FeeBumpMaxFeeField = ({
  xdr,
  networkPassphrase,
}: {
  xdr: string;
  networkPassphrase: string;
}) => {
  const fees = getFeeBumpFees({ feeBumpXdr: xdr, networkPassphrase });

  if (!fees) {
    return null;
  }

  const note =
    fees.innerResourceFee !== null
      ? `The most the fee-paying account can be charged. Includes the inner transaction's resource fee of ${formatStroops(fees.innerResourceFee)}; any unused refundable part of it is returned.`
      : "The most the fee-paying account can be charged.";

  return (
    <PageCard>
      <Input
        id="fee-bump-max-fee"
        fieldSize="md"
        label="Maximum fee"
        value={formatStroops(fees.maxFee)}
        note={note}
        disabled
      />
    </PageCard>
  );
};
