"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  CopyText,
  Icon,
  IconButton,
  Text,
} from "@stellar/design-system";
import {
  authorizeEntry,
  inspectAuthEntry,
  Keypair,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";

import { Box } from "@/components/layout/Box";
import { CodeEditor } from "@/components/CodeEditor";
import { ErrorText } from "@/components/ErrorText";
import { SignTransactionXdr } from "@/components/SignTransactionXdr";
import { TextPicker } from "@/components/FormElements/TextPicker";

import { canSignAuthEntry } from "@/helpers/authEntryWallets";
import {
  applyExternalSignature,
  getAuthEntrySignaturePayload,
} from "@/helpers/authEntrySignaturePayload";
import { decodeXdr } from "@/helpers/decodeXdr";
import { signAuthEntryWithWallet } from "@/helpers/signAuthEntryWithWallet";
import { isAddressAuthEntry } from "@/helpers/sorobanAuthUtils";
import { prettifyJsonString } from "@/helpers/prettifyJsonString";
import { useIsXdrInit } from "@/hooks/useIsXdrInit";
import { useStore } from "@/store/useStore";

import { validate } from "@/validate";
import { trackEvent, TrackingEvent } from "@/metrics/tracking";

/**
 * A single auth entry row: "Entry #N" + Unsigned/Signed badge + chevron.
 *
 * Chevron expands to show the decoded auth entry JSON (via StellarXdr WASM
 * decode, same approach as XDR viewer/diff pages). When `showSigningArea` is
 * true ("Sign individually" mode), the expanded view includes an embedded
 * `SignTransactionXdr` with `customSignFn` for auth-entry-specific signing.
 */
export const AuthEntryItem = ({
  index,
  entryXdr,
  isSigned,
  isImported,
  showSigningArea,
  autoExpand,
  builtXdr,
  authEntriesXdr,
  validUntilLedgerSeq,
  networkPassphrase,
  onAuthSigned,
}: {
  index: number;
  entryXdr: string;
  isSigned: boolean;
  /**
   * When true, the entry was already signed before Lab saw it — signed
   * outside Lab, by another tool, a wallet's `signAuthEntry` or a custom
   * account signer.
   */
  isImported?: boolean;
  showSigningArea: boolean;
  /** When true, automatically expand this entry */
  autoExpand?: boolean;
  /** The built transaction XDR — passed to SignTransactionXdr */
  builtXdr: string;
  /** All auth entry XDR strings */
  authEntriesXdr: string[];
  /** Ledger sequence after which the auth entry expires */
  validUntilLedgerSeq: number;
  /** Network passphrase for signing */
  networkPassphrase: string;
  /** Called when this entry is signed (index + signed XDR) */
  onAuthSigned: (index: number, signedEntryXdr: string) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(Boolean(autoExpand));
  const [isWalletSigning, setIsWalletSigning] = useState(false);
  const [walletErrorMsg, setWalletErrorMsg] = useState("");
  const [expiration, setExpiration] = useState<number | null>(null);
  const [externalSignature, setExternalSignature] = useState("");
  const [externalErrorMsg, setExternalErrorMsg] = useState("");
  const [externalSuccessMsg, setExternalSuccessMsg] = useState("");
  const [isApplyingSignature, setIsApplyingSignature] = useState(false);
  const isXdrInit = useIsXdrInit();
  const { walletKit } = useStore();

  // The address the entry has to be signed for, and whether it needs a
  // signature of its own — source-account credentials are covered by the
  // transaction envelope signature.
  const { entryAddress, needsSignature, isContractAddress } = useMemo(() => {
    try {
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(entryXdr, "base64");
      const address = inspectAuthEntry(entry).address;

      return {
        entryAddress: address,
        needsSignature: isAddressAuthEntry(entry),
        isContractAddress: Boolean(address && StrKey.isValidContract(address)),
      };
    } catch {
      return {
        entryAddress: null,
        needsSignature: false,
        isContractAddress: false,
      };
    }
  }, [entryXdr]);

  // Only wallets that implement the Stellar Wallets Kit's `signAuthEntry`
  // can sign an auth entry.
  const canSignWithWallet =
    needsSignature && canSignAuthEntry(walletKit?.walletType);

  // The expiration the payload is shown for. It is captured the first time the
  // entry is opened, because the hash covers it: changing it afterwards
  // invalidates every signature made for the payload.
  const effectiveExpiration = expiration ?? validUntilLedgerSeq;

  const expirationError =
    expiration !== null && (!Number.isInteger(expiration) || expiration < 0)
      ? "Enter a valid ledger sequence."
      : undefined;

  // The entry the payload was shown for. A new simulation picks a new nonce,
  // which changes the hash, so a signature made for the previous payload is
  // stale.
  const [payloadEntryXdr, setPayloadEntryXdr] = useState<string | null>(null);
  const isPayloadStale = Boolean(
    payloadEntryXdr && payloadEntryXdr !== entryXdr,
  );

  useEffect(() => {
    if (isExpanded && expiration === null && validUntilLedgerSeq > 0) {
      setExpiration(validUntilLedgerSeq);
    }
  }, [isExpanded, expiration, validUntilLedgerSeq]);

  // Auto-expand when this entry becomes the next unsigned entry
  useEffect(() => {
    if (autoExpand) {
      setIsExpanded(true);
    }
  }, [autoExpand]);

  // Decode the auth entry XDR to JSON for display
  const decoded = isExpanded
    ? decodeXdr({
        xdrType: "SorobanAuthorizationEntry",
        xdrBlob: entryXdr,
        isReady: isXdrInit,
      })
    : null;

  const decodedJson = decoded?.jsonString
    ? prettifyJsonString(decoded.jsonString)
    : "";

  // The payload an outside signer has to sign: the 32-byte hash of the
  // entry's `HashIdPreimage`.
  const signaturePayload = useMemo(() => {
    if (!needsSignature || effectiveExpiration <= 0) {
      return null;
    }

    try {
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(entryXdr, "base64");

      return getAuthEntrySignaturePayload({
        entry,
        validUntilLedgerSeq: effectiveExpiration,
        networkPassphrase,
      });
    } catch {
      return null;
    }
  }, [
    entryXdr,
    effectiveExpiration,
    needsSignature,
    networkPassphrase,
  ]);

  useEffect(() => {
    if (isExpanded && payloadEntryXdr === null && signaturePayload) {
      setPayloadEntryXdr(entryXdr);
    }
  }, [isExpanded, payloadEntryXdr, signaturePayload, entryXdr]);

  /**
   * Writes a signature produced outside Lab into the entry.
   */
  const handleApplyExternalSignature = useCallback(async () => {
    setIsApplyingSignature(true);
    setExternalErrorMsg("");
    setExternalSuccessMsg("");

    try {
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(entryXdr, "base64");

      const signed = await applyExternalSignature({
        entry,
        signature: externalSignature,
        validUntilLedgerSeq: effectiveExpiration,
        networkPassphrase,
      });

      onAuthSigned(index, signed.toXdr("base64"));
      setExternalSuccessMsg("Signature attached to the auth entry.");

      trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_SUCCESS, {
        entryIndex: index + 1,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setExternalErrorMsg(msg);

      trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_ERROR, {
        entryIndex: index + 1,
      });
    } finally {
      setIsApplyingSignature(false);
    }
  }, [
    entryXdr,
    externalSignature,
    effectiveExpiration,
    networkPassphrase,
    onAuthSigned,
    index,
  ]);

  /**
   * Custom sign function for this specific entry. Called by
   * SignTransactionXdr instead of its default envelope signing.
   */
  const handleCustomSign = useCallback(
    async ({ secretKeys }: { sigType: string; secretKeys: string[] }) => {
      try {
        const entry = xdr.SorobanAuthorizationEntry.fromXdr(
          authEntriesXdr[index],
          "base64",
        );

        if (isAddressAuthEntry(entry)) {
          const secretKey = secretKeys[0];

          if (!secretKey || validate.getSecretKeyError(secretKey)) {
            // Nothing was signed — say so instead of reporting a success that
            // didn't happen.
            return {
              successMessage: "",
              errorMessage:
                "Enter a valid secret key to sign this auth entry.",
            };
          }

          const keypair = Keypair.fromSecret(secretKey);
          const signed = await authorizeEntry(
            entry,
            keypair,
            validUntilLedgerSeq,
            networkPassphrase,
          );
          onAuthSigned(index, signed.toXdr("base64"));
        } else {
          onAuthSigned(index, authEntriesXdr[index]);
        }

        trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_SUCCESS, {
          entryIndex: index + 1,
        });
        return {
          successMessage: `Signed entry #${index + 1}`,
          errorMessage: "",
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_ERROR, {
          entryIndex: index + 1,
        });
        return { successMessage: "", errorMessage: msg };
      }
    },
    [
      authEntriesXdr,
      index,
      validUntilLedgerSeq,
      networkPassphrase,
      onAuthSigned,
    ],
  );

  /**
   * Signs the entry with the connected wallet.
   *
   * The wallet signs the entry's hash preimage and returns a raw signature
   * over it, which `authorizeEntry` puts into the entry's credentials.
   */
  const handleWalletSign = useCallback(async () => {
    setIsWalletSigning(true);
    setWalletErrorMsg("");

    try {
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(
        authEntriesXdr[index],
        "base64",
      );

      const signed = await signAuthEntryWithWallet({
        entry,
        validUntilLedgerSeq,
        networkPassphrase,
      });

      onAuthSigned(index, signed.toXdr("base64"));

      trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_SUCCESS, {
        entryIndex: index + 1,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setWalletErrorMsg(msg);

      trackEvent(TrackingEvent.SOROBAN_AUTH_SIGN_ENTRY_ERROR, {
        entryIndex: index + 1,
      });
    } finally {
      setIsWalletSigning(false);
    }
  }, [authEntriesXdr, index, validUntilLedgerSeq, networkPassphrase, onAuthSigned]);

  return (
    <div
      className="SorobanAuthSigning__entry"
      data-is-expanded={isExpanded || undefined}
    >
      <div
        className="SorobanAuthSigning__entry-header"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <Box gap="sm" direction="row" align="center">
          <Text as="span" size="xs" weight="bold">
            {`Entry #${index + 1}`}
          </Text>
          <Badge variant={isSigned ? "success" : "tertiary"} size="sm">
            {isSigned
              ? isContractAddress
                ? "Signature attached, checked at Validate"
                : isImported
                  ? "Signed (imported)"
                  : "Signed"
              : "Unsigned"}
          </Badge>
        </Box>
        <IconButton
          altText="chevron"
          icon={isExpanded ? <Icon.ChevronUp /> : <Icon.ChevronDown />}
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
        />
      </div>

      {isExpanded && (
        <Box gap="sm">
          <div className="SorobanAuthSigning__entry-details">
            {decodedJson ? (
              <CodeEditor
                value={decodedJson}
                selectedLanguage="json"
                maxHeightInRem="20"
              />
            ) : decoded?.error ? (
              <Text as="div" size="xs">
                {decoded.error}
              </Text>
            ) : (
              <Text as="div" size="xs">
                Decoding...
              </Text>
            )}
          </div>
          {/* Per-entry signing area — only in "Sign individually" mode */}
          {showSigningArea && (
            <SignTransactionXdr
              id={`auth-sign-entry-${index}`}
              title={`Add signature to sign entry #${index + 1}`}
              xdrToSign={builtXdr}
              customSignFn={handleCustomSign}
              onDoneAction={() => {
                // Success/error handled by customSignFn callback
              }}
            />
          )}

          {/* Wallet signing — for wallets that can sign an auth entry */}
          {showSigningArea && canSignWithWallet ? (
            <Box gap="sm">
              <Button
                size="md"
                variant="tertiary"
                onClick={handleWalletSign}
                isLoading={isWalletSigning}
                disabled={!entryAddress}
              >
                Sign with wallet
              </Button>

              {walletErrorMsg ? (
                <ErrorText errorMessage={walletErrorMsg} size="sm" />
              ) : null}
            </Box>
          ) : null}

          {/* Signing outside Lab — for accounts Lab can't sign for */}
          {showSigningArea && needsSignature && signaturePayload ? (
            <Box gap="sm" addlClassName="SorobanAuthSigning__externalSigning">
              <Text as="h4" size="xs" weight="medium">
                Sign outside Lab
              </Text>

              <Text as="div" size="xs">
                {isContractAddress
                  ? "This entry is for a contract account, so only its own __check_auth can say whether the signature is valid. Validate checks it."
                  : "Sign the payload with the key of this address and paste the signature back."}
              </Text>

              <Box gap="xs" direction="row" align="center" wrap="wrap">
                <Text as="div" size="xs" weight="medium">
                  Payload hash
                </Text>
                <CopyText textToCopy={signaturePayload.hash}>
                  <Button
                    size="sm"
                    variant="tertiary"
                    icon={<Icon.Copy01 />}
                    iconPosition="left"
                    onClick={(e) => {
                      e.preventDefault();
                    }}
                  >
                    Copy
                  </Button>
                </CopyText>
              </Box>

              <div className="FieldNote FieldNote--note FieldNote--md">
                {signaturePayload.hash}
              </div>

              {isPayloadStale ? (
                <ErrorText
                  errorMessage="The authorization entry changed after the payload was shown, so its hash changed. Sign the payload again."
                  size="sm"
                />
              ) : null}

              <TextPicker
                id={`auth-sign-entry-${index}-expiration`}
                label="Signature expiration ledger"
                value={String(effectiveExpiration)}
                error={expirationError}
                disabled={isSigned}
                onChange={(e) => {
                  const value = e.target.value;
                  const parsed = Number(value);

                  if (!Number.isInteger(parsed) || parsed < 0) {
                    return;
                  }

                  setExpiration(parsed);
                }}
              />

              <TextPicker
                id={`auth-sign-entry-${index}-external-signature`}
                label={
                  isContractAddress
                    ? "Signature (base64 ScVal or signed entry)"
                    : "Signature (base64)"
                }
                placeholder="Paste the signature"
                value={externalSignature}
                disabled={isSigned}
                onChange={(e) => {
                  setExternalSignature(e.target.value);
                }}
              />

              <Box gap="sm" direction="row" align="center" wrap="wrap">
                <Button
                  size="md"
                  variant="secondary"
                  onClick={handleApplyExternalSignature}
                  isLoading={isApplyingSignature}
                  disabled={!externalSignature.trim()}
                >
                  Apply signature
                </Button>

                {externalSuccessMsg ? (
                  <Text as="div" size="xs">
                    {externalSuccessMsg}
                  </Text>
                ) : null}

                {externalErrorMsg ? (
                  <ErrorText errorMessage={externalErrorMsg} size="sm" />
                ) : null}
              </Box>
            </Box>
          ) : null}
        </Box>
      )}
    </div>
  );
};
