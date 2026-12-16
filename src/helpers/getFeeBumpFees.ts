import { FeeBumpTransaction, TransactionBuilder } from "@stellar/stellar-sdk";

export type FeeBumpFees = {
  /** The fee bump's `fee`: the most the fee-paying account can be charged, in stroops. */
  maxFee: string;
  /**
   * The resource fee the inner Soroban transaction declares, in stroops. It is
   * part of `maxFee`. `null` when the inner transaction is not a Soroban
   * transaction.
   */
  innerResourceFee: string | null;
};

/**
 * Reads the fees a fee bump transaction commits its fee-paying account to.
 *
 * @param feeBumpXdr - Base64 encoded fee bump transaction envelope.
 * @param networkPassphrase - Passphrase of the network the envelope is for.
 * @returns The fees, or `null` when the XDR is not a fee bump transaction.
 */
export const getFeeBumpFees = ({
  feeBumpXdr,
  networkPassphrase,
}: {
  feeBumpXdr: string;
  networkPassphrase: string;
}): FeeBumpFees | null => {
  try {
    const tx = TransactionBuilder.fromXdr(feeBumpXdr, networkPassphrase);

    if (!(tx instanceof FeeBumpTransaction)) {
      return null;
    }

    const innerEnvelope = tx.innerTransaction.toEnvelope();
    let innerResourceFee: string | null = null;

    if (innerEnvelope.type === "envelopeTypeTx") {
      const ext = innerEnvelope.value.tx.ext;

      if (ext.type === "sorobanData") {
        innerResourceFee = ext.value.resourceFee.toString();
      }
    }

    return { maxFee: tx.fee, innerResourceFee };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    return null;
  }
};
