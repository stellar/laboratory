"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Icon, RadioButton, Text } from "@stellar/design-system";
import {
  authorizeEntry,
  inspectAuthEntry,
  Keypair,
  xdr,
} from "@stellar/stellar-sdk";

import { SignTransactionXdr } from "@/components/SignTransactionXdr";
import { Box } from "@/components/layout/Box";

import { AuthEntryItem } from "./AuthEntryItem";

import { validate } from "@/validate";
import {
  getImportedSignedEntryIndices,
  isAddressAuthEntry,
  secretKeyMatchesAddress,
} from "@/helpers/sorobanAuthUtils";
import { trackEvent, TrackingEvent } from "@/metrics/tracking";

import "./styles.scss";

type SignMode = "all" | "individual";

/**
 * Signs auth entries with the provided secret keys via `authorizeEntry()`.
 * Returns signed entries for the given indices.
 *
 * Every entry is signed with the key that belongs to its own address — an
 * entry whose address no key matches is left unsigned.
 */
const signAuthEntries = async ({
  authEntriesXdr,
  entryIndices,
  secretKeys,
  validUntilLedgerSeq,
  networkPassphrase,
}: {
  authEntriesXdr: string[];
  entryIndices: number[];
  secretKeys: string[];
  validUntilLedgerSeq: number;
  networkPassphrase: string;
}): Promise<{ index: number; signedEntryXdr: string }[]> => {
  const results: { index: number; signedEntryXdr: string }[] = [];

  const usableKeys = secretKeys.filter(
    (secretKey) => secretKey && !validate.getSecretKeyError(secretKey),
  );

  for (const idx of entryIndices) {
    const entry = xdr.SorobanAuthorizationEntry.fromXdr(
      authEntriesXdr[idx],
      "base64",
    );

    // Only sign entries with address credentials — source account
    // credentials are authorized by the transaction envelope signature
    if (!isAddressAuthEntry(entry)) {
      continue;
    }

    const { address } = inspectAuthEntry(entry);
    const secretKey = usableKeys.find((key) =>
      secretKeyMatchesAddress(key, address),
    );

    if (!secretKey) {
      continue;
    }

    const keypair = Keypair.fromSecret(secretKey);
    const signed = await authorizeEntry(
      entry,
      keypair,
      validUntilLedgerSeq,
      networkPassphrase,
    );
    results.push({ index: idx, signedEntryXdr: signed.toXdr("base64") });
  }

  return results;
};

/**
 * Card component that orchestrates Soroban auth entry signing.
 *
 * Uses `SignTransactionXdr` with a `customSignFn` to call `authorizeEntry()`
 * instead of envelope signing, preserving the full signing UI (secret key,
 * wallet extension, hardware wallet tabs).
 *
 * - Collapsed: only shows header with entry count + "View auth entries"
 * - Expanded "Sign all": entry list + one shared signing area at the bottom
 * - Expanded "Sign individually": each entry has its own embedded signing area
 */
export const SorobanAuthSigningCard = ({
  authEntriesXdr,
  signedAuthEntriesXdr,
  builtXdr,
  validUntilLedgerSeq,
  networkPassphrase,
  onAuthEntrySigned,
  onAllEntriesSigned,
}: {
  authEntriesXdr: string[];
  signedAuthEntriesXdr: string[];
  /** The built transaction XDR — passed to SignTransactionXdr for display */
  builtXdr: string;
  /** Ledger sequence after which the auth entries expire */
  validUntilLedgerSeq: number;
  /** Network passphrase for signing */
  networkPassphrase: string;
  /** Called when a single entry is signed (index + signed XDR) */
  onAuthEntrySigned: (index: number, signedEntryXdr: string) => void;
  /** Called when all entries have been signed */
  onAllEntriesSigned: (signedEntries: string[]) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [signMode, setSignMode] = useState<SignMode>("all");

  const entryCount = authEntriesXdr.length;
  const signedCount = signedAuthEntriesXdr.filter(Boolean).length;
  const allSigned = signedCount === entryCount && entryCount > 0;

  // Trigger onAllEntriesSigned when individual signing completes all entries.
  // Only needed in individual mode — "Sign all" calls onAllEntriesSigned
  // directly in handleCustomSignAll.
  useEffect(() => {
    if (allSigned && signMode === "individual") {
      onAllEntriesSigned(signedAuthEntriesXdr);
    }
    // Only trigger when allSigned changes to true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSigned]);

  const unsignedIndices = authEntriesXdr
    .map((_, i) => i)
    .filter((i) => !signedAuthEntriesXdr[i]);

  // Entries that were already signed before Lab saw them — signed outside
  // Lab, by another tool, a wallet's `signAuthEntry` or a custom account
  // signer such as ML-DSA, a passkey or a smart account.
  const importedSignedIndices = getImportedSignedEntryIndices({
    authEntriesXdr,
    signedAuthEntriesXdr,
  });

  /**
   * Custom sign function for "Sign all" mode. Called by SignTransactionXdr
   * instead of its default envelope signing logic.
   */
  const handleCustomSignAll = useCallback(
    async ({ secretKeys }: { sigType: string; secretKeys: string[] }) => {
      try {
        const results = await signAuthEntries({
          authEntriesXdr,
          entryIndices: unsignedIndices,
          secretKeys,
          validUntilLedgerSeq,
          networkPassphrase,
        });

        // Build the complete signed entries array
        const merged = [...signedAuthEntriesXdr];
        results.forEach(({ index, signedEntryXdr }) => {
          merged[index] = signedEntryXdr;
          onAuthEntrySigned(index, signedEntryXdr);
        });

        // If all are now signed, trigger assembly
        const willAllBeSigned = authEntriesXdr.every((_, i) => merged[i]);
        if (willAllBeSigned) {
          onAllEntriesSigned(merged);
        }

        const count = results.length;
        trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ALL_SUCCESS, {
          entryCount: count,
        });

        // Nothing was signed — say so instead of reporting a success that
        // didn't happen. The usual cause is a secret key that doesn't belong
        // to any of the entries' addresses.
        if (count === 0) {
          return {
            successMessage: "",
            errorMessage:
              "No auth entries were signed. The secret key has to belong to the address of the auth entry it signs.",
          };
        }

        return {
          successMessage: `Signed ${count} auth ${count === 1 ? "entry" : "entries"}`,
          errorMessage: "",
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ALL_ERROR);
        return { successMessage: "", errorMessage: msg };
      }
    },
    [
      authEntriesXdr,
      unsignedIndices,
      signedAuthEntriesXdr,
      validUntilLedgerSeq,
      networkPassphrase,
      onAuthEntrySigned,
      onAllEntriesSigned,
    ],
  );

  return (
    <div className="SorobanAuthSigning">
      <div
        className={`SorobanAuthSigning__header${isExpanded ? " SorobanAuthSigning__header--expanded" : ""}`}
      >
        <div className="SorobanAuthSigning__header-text">
          <Text
            as="div"
            size="sm"
            weight="medium"
            addlClassName="SorobanAuthSigning__header-title"
          >
            This transaction requires additional authorization signatures
          </Text>
          <Text as="div" size="sm">
            {`${entryCount} authorization ${entryCount === 1 ? "entry" : "entries"} detected`}
          </Text>
        </div>

        <Button
          size="md"
          variant="secondary"
          icon={isExpanded ? <Icon.ChevronUp /> : <Icon.ChevronDown />}
          iconPosition="right"
          onClick={() => {
            if (!isExpanded) {
              trackEvent(TrackingEvent.SOROBAN_AUTH_CARD_EXPAND, {
                entryCount,
              });
            }
            setIsExpanded(!isExpanded);
          }}
        >
          View auth entries
        </Button>
      </div>

      {isExpanded && (
        <div className="SorobanAuthSigning__body">
          {/* Sign mode radio */}
          <Box gap="md" direction="row">
            <RadioButton
              id="sign-mode-all"
              label="Sign all entries"
              fieldSize="sm"
              name="sign-mode"
              value="all"
              checked={signMode === "all"}
              onChange={() => {
                setSignMode("all");
                trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_MODE_CHANGE, {
                  mode: "all",
                });
              }}
            />
            <RadioButton
              id="sign-mode-individual"
              label="Sign individually"
              fieldSize="sm"
              name="sign-mode"
              value="individual"
              checked={signMode === "individual"}
              onChange={() => {
                setSignMode("individual");
                trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_MODE_CHANGE, {
                  mode: "individual",
                });
              }}
            />
          </Box>

          {/* Entry list */}
          <Box gap="md">
            <div className="SorobanAuthSigning__entries">
              {authEntriesXdr.map((entryXdr, idx) => (
                <AuthEntryItem
                  key={`auth-entry-${idx}`}
                  index={idx}
                  entryXdr={entryXdr}
                  isSigned={Boolean(signedAuthEntriesXdr[idx])}
                  isImported={importedSignedIndices.includes(idx)}
                  showSigningArea={signMode === "individual"}
                  autoExpand={
                    signMode === "individual" && idx === unsignedIndices[0]
                  }
                  builtXdr={builtXdr}
                  authEntriesXdr={authEntriesXdr}
                  validUntilLedgerSeq={validUntilLedgerSeq}
                  networkPassphrase={networkPassphrase}
                  onAuthSigned={onAuthEntrySigned}
                />
              ))}
            </div>

            {/* Shared signing area — only in "Sign all" mode */}
            {signMode === "all" && !allSigned && (
              <SignTransactionXdr
                id="auth-sign-all"
                title="Add signature to sign all entries"
                xdrToSign={builtXdr}
                customSignFn={handleCustomSignAll}
                onDoneAction={() => {
                  // Success/error handled by customSignFn callbacks
                }}
              />
            )}
          </Box>
        </div>
      )}
    </div>
  );
};
