import {
  Address,
  authorizeInvocation,
  Keypair,
  Networks,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";

import {
  applyExternalSignature,
  getAuthEntrySignaturePayload,
} from "@/helpers/authEntrySignaturePayload";
import { isSignedAuthEntry } from "@/helpers/sorobanAuthUtils";

const NETWORK = Networks.TESTNET;
const VALID_UNTIL = 1_000_000;

const buildInvocation = (): xdr.SorobanAuthorizedInvocation =>
  new xdr.SorobanAuthorizedInvocation({
    function:
      xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(
            "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
          ).toScAddress(),
          functionName: "transfer",
          args: [nativeToScVal("1", { type: "i128" })],
        }),
      ),
    subInvocations: [],
  });

/** An unsigned entry for a contract account. */
const contractAccountEntry = () =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: new Address(
          "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
        ).toScAddress(),
        nonce: xdr.Int64.fromString("1"),
        signatureExpirationLedger: 0,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: buildInvocation(),
  });

describe("getAuthEntrySignaturePayload", () => {
  it("returns the 32-byte hash of the preimage and the preimage itself", async () => {
    const keypair = Keypair.random();
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const payload = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    expect(payload.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(payload.validUntilLedgerSeq).toBe(VALID_UNTIL);
    expect(payload.preimage.length).toBeGreaterThan(0);
  });

  it("produces a different hash for a different expiration", async () => {
    const keypair = Keypair.random();
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const first = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });
    const second = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL + 1,
      networkPassphrase: NETWORK,
    });

    expect(first.hash).not.toBe(second.hash);
  });
});

describe("applyExternalSignature", () => {
  it("applies a signature made over the payload hash", async () => {
    const keypair = Keypair.random();
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const payload = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    const signature = keypair.sign(Buffer.from(payload.hash, "hex"));

    const signed = await applyExternalSignature({
      entry,
      signature: Buffer.from(signature).toString("base64"),
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    expect(isSignedAuthEntry(signed)).toBe(true);
  });

  it("rejects a signature made with the wrong key", async () => {
    const keypair = Keypair.random();
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const payload = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    const signature = Keypair.random().sign(
      Buffer.from(payload.hash, "hex"),
    );

    await expect(
      applyExternalSignature({
        entry,
        signature: Buffer.from(signature).toString("base64"),
        validUntilLedgerSeq: VALID_UNTIL,
        networkPassphrase: NETWORK,
      }),
    ).rejects.toThrow();
  });

  it("rejects a signature made for a different expiration", async () => {
    const keypair = Keypair.random();
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const payload = getAuthEntrySignaturePayload({
      entry,
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    const signature = keypair.sign(Buffer.from(payload.hash, "hex"));

    await expect(
      applyExternalSignature({
        entry,
        signature: Buffer.from(signature).toString("base64"),
        validUntilLedgerSeq: VALID_UNTIL + 1,
        networkPassphrase: NETWORK,
      }),
    ).rejects.toThrow();
  });

  it("accepts a signature ScVal for a contract account", async () => {
    const entry = contractAccountEntry();
    const signatureScVal = xdr.ScVal.scvBytes(new Uint8Array([1, 2, 3]));

    const signed = await applyExternalSignature({
      entry,
      signature: signatureScVal.toXDR("base64"),
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    expect(isSignedAuthEntry(signed)).toBe(true);
  });

  it("accepts a whole signed entry", async () => {
    const keypair = Keypair.random();
    const signed = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: VALID_UNTIL,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const result = await applyExternalSignature({
      entry: contractAccountEntry(),
      signature: signed.toXDR("base64"),
      validUntilLedgerSeq: VALID_UNTIL,
      networkPassphrase: NETWORK,
    });

    expect(result.toXDR("base64")).toBe(signed.toXDR("base64"));
  });

  it("rejects an empty signature", async () => {
    await expect(
      applyExternalSignature({
        entry: contractAccountEntry(),
        signature: "   ",
        validUntilLedgerSeq: VALID_UNTIL,
        networkPassphrase: NETWORK,
      }),
    ).rejects.toThrow("Enter a signature to apply.");
  });
});
