"use client";

import {
  FeeBumpTransaction,
  OperationRecord,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import { useImportFlowStore } from "@/store/createTransactionFlowStore";
import { useStore } from "@/store/useStore";

import { TransactionStepName } from "@/components/TransactionStepper";

import { AuthModeType } from "@/types/types";

import { SimulateStepContent as SharedSimulateStepContent } from "../../components/SimulateStepContent";

const isInvokeContractTx = (xdr: string, passphrase: string): boolean => {
  if (!xdr || !passphrase) return false;
  try {
    const tx = TransactionBuilder.fromXdr(xdr, passphrase) as
      | Transaction
      | FeeBumpTransaction;
    const operations =
      tx instanceof FeeBumpTransaction
        ? tx.innerTransaction.operations
        : tx.operations;
    const firstOp = operations?.[0] as OperationRecord | undefined;
    if (firstOp?.type !== "invokeHostFunction") return false;
    return firstOp.func.type === "hostFunctionTypeInvokeContract";
  } catch {
    return false;
  }
};

/**
 * Import-flow wrapper around the shared simulate step.
 *
 * Reads the imported XDR from the import slice, derives `isInvokeContract` by
 * inspecting the parsed transaction's first operation, and forwards the
 * simulate slice + actions from `useImportFlowStore` to the shared component.
 */
export const SimulateStepContent = ({
  steps,
}: {
  steps: TransactionStepName[];
}) => {
  const { network } = useStore();
  const {
    import: importState,
    simulate,
    highestCompletedStep,
    setSimulateInstructionLeeway,
    setSimulateAuthMode,
    setSimulationResult,
    setSimulationReadOnly,
    setAuthEntriesXdr,
    setSignedAuthEntriesXdr,
    setAssembledXdr,
    resetDownstreamState,
    resetAll,
  } = useImportFlowStore();

  const importXdr = importState?.importXdr ?? "";
  const isInvokeContract = isInvokeContractTx(importXdr, network.passphrase);

  // A transaction that already carries authorization entries can only be
  // simulated in enforce mode — record mode fails with "cannot set authMode to
  // 'record' with an auth footprint". This happens when the auth entries were
  // signed outside Lab, e.g. by a wallet's `signAuthEntry` or a custom account
  // signer such as ML-DSA, a passkey or a smart account.
  const hasAuthEntries = Boolean(importState?.hasAuthEntries);
  const effectiveSimulate = hasAuthEntries
    ? { ...simulate, authMode: "enforce" as AuthModeType }
    : simulate;

  return (
    <SharedSimulateStepContent
      xdrToSimulate={importXdr}
      isInvokeContract={isInvokeContract}
      isAuthModeLocked={hasAuthEntries}
      steps={steps}
      highestCompletedStep={highestCompletedStep}
      simulate={effectiveSimulate}
      actions={{
        setInstructionLeeway: setSimulateInstructionLeeway,
        setAuthMode: setSimulateAuthMode,
        setSimulationResult,
        setSimulationReadOnly,
        setAuthEntriesXdr,
        setSignedAuthEntriesXdr,
        setAssembledXdr,
        resetDownstreamState,
      }}
      onClearAll={resetAll}
    />
  );
};
