import { Address, StrKey, xdr } from "@stellar/stellar-sdk";

/**
 * Returns the contract ID of a contract created by a deploy transaction.
 *
 * The create-contract host function returns the new contract's address, so the
 * transaction's return value is the source of truth. The footprint is not: it
 * is sorted by ledger key, so when the constructor writes another contract's
 * storage, that contract can come first.
 */
export const getDeployedContractId = (
  returnValue: xdr.ScVal | undefined,
): string | null => {
  if (returnValue?.type !== "scvAddress") {
    return null;
  }

  try {
    const contractId = Address.fromScVal(returnValue).toString();

    return StrKey.isValidContract(contractId) ? contractId : null;
  } catch {
    return null;
  }
};
