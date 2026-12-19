import {
  Account,
  Address,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  authorizeInvocation,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import {
  extractAuthEntries,
  getAuthEntriesFromTransaction,
  getImportedSignedEntryIndices,
  isAddressAuthEntry,
  isSignedAuthEntry,
  replaceAuthEntries,
} from "../../src/helpers/sorobanAuthUtils";

const NETWORK = Networks.TESTNET;

/** A minimal invocation tree for building authorization entries. */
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

describe("isAddressAuthEntry", () => {
  const keypair = Keypair.random();

  it("returns false for source-account credentials", () => {
    const entry = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: buildInvocation(),
    });

    expect(isAddressAuthEntry(entry)).toBe(false);
  });

  it("returns true for legacy address credentials (SOROBAN_CREDENTIALS_ADDRESS)", async () => {
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    expect(entry.credentials.type).toBe("sorobanCredentialsAddress");
    expect(isAddressAuthEntry(entry)).toBe(true);
  });

  it("returns true for CAP-71 V2 address credentials (SOROBAN_CREDENTIALS_ADDRESS_V2)", async () => {
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: true,
    });

    expect(entry.credentials.type).toBe("sorobanCredentialsAddressV2");
    expect(isAddressAuthEntry(entry)).toBe(true);
  });
});

describe("extractAuthEntries", () => {
  it("collects auth entries across all results", () => {
    const response = {
      result: {
        results: [
          { auth: ["entryA", "entryB"] },
          { auth: ["entryC"] },
          { auth: [] },
          {},
        ],
      },
    };

    expect(extractAuthEntries(response)).toEqual([
      "entryA",
      "entryB",
      "entryC",
    ]);
  });

  it("returns an empty array when there are no results", () => {
    expect(extractAuthEntries({})).toEqual([]);
    expect(extractAuthEntries({ result: {} })).toEqual([]);
  });
});

describe("replaceAuthEntries", () => {
  /** A transaction with a single invokeHostFunction op carrying `auth`. */
  const buildTx = (auth: xdr.SorobanAuthorizationEntry[]) =>
    new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), {
      fee: BASE_FEE,
      networkPassphrase: NETWORK,
    })
      .addOperation(
        Operation.invokeHostFunction({
          func: xdr.HostFunction.hostFunctionTypeInvokeContract(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(
                "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
              ).toScAddress(),
              functionName: "transfer",
              args: [nativeToScVal("1", { type: "i128" })],
            }),
          ),
          auth,
        }),
      )
      .setTimeout(30)
      .build();

  const unsignedEntry = () =>
    new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: buildInvocation(),
    });

  /** Auth entries of the first operation of an encoded envelope. */
  const authOf = (envelopeXdr: string) => {
    const envelope = xdr.TransactionEnvelope.fromXdr(envelopeXdr, "base64");
    const op = xdr.expectUnionVariant(envelope, "envelopeTypeTx").v1.tx
      .operations[0];

    return xdr.expectUnionVariant(op.body, "invokeHostFunction")
      .invokeHostFunctionOp.auth;
  };

  it("puts the signed entries into the resulting XDR", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const result = replaceAuthEntries(buildTx([unsignedEntry()]), [
      signed.toXdr("base64"),
    ]);

    expect(authOf(result).map((entry) => entry.toXdr("base64"))).toEqual([
      signed.toXdr("base64"),
    ]);
  });

  it("replaces the existing entries rather than appending to them", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const result = replaceAuthEntries(buildTx([unsignedEntry()]), [
      signed.toXdr("base64"),
    ]);

    expect(authOf(result)).toHaveLength(1);
    expect(isAddressAuthEntry(authOf(result)[0])).toBe(true);
  });

  it("leaves the source transaction untouched", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });
    const transaction = buildTx([unsignedEntry()]);
    const before = transaction.toXdr();

    replaceAuthEntries(transaction, [signed.toXdr("base64")]);

    expect(transaction.toXdr()).toBe(before);
    expect(authOf(before).map((entry) => entry.credentials.type)).toEqual([
      "sorobanCredentialsSourceAccount",
    ]);
  });
});

describe("isSignedAuthEntry", () => {
  const keypair = Keypair.random();

  it("returns false for an unsigned address entry", () => {
    const entry = new xdr.SorobanAuthorizationEntry({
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

    expect(isAddressAuthEntry(entry)).toBe(true);
    expect(isSignedAuthEntry(entry)).toBe(false);
  });

  it("returns true for an address entry signed outside Lab", async () => {
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    expect(isSignedAuthEntry(entry)).toBe(true);
  });

  it("returns true for a CAP-71 V2 address entry signed outside Lab", async () => {
    const entry = await authorizeInvocation({
      signer: keypair,
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: true,
    });

    expect(isSignedAuthEntry(entry)).toBe(true);
  });

  it("returns false for source-account credentials", () => {
    const entry = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: buildInvocation(),
    });

    expect(isSignedAuthEntry(entry)).toBe(false);
  });
});

describe("getAuthEntriesFromTransaction", () => {
  const buildTx = (auth: xdr.SorobanAuthorizationEntry[]) =>
    new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), {
      fee: BASE_FEE,
      networkPassphrase: NETWORK,
    })
      .addOperation(
        Operation.invokeHostFunction({
          func: xdr.HostFunction.hostFunctionTypeInvokeContract(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(
                "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
              ).toScAddress(),
              functionName: "transfer",
              args: [nativeToScVal("1", { type: "i128" })],
            }),
          ),
          auth,
        }),
      )
      .setTimeout(30)
      .build();

  it("returns the auth entries of the transaction", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const entries = getAuthEntriesFromTransaction(buildTx([signed]));

    expect(entries).toHaveLength(1);
    expect(entries[0].toXdr("base64")).toBe(signed.toXdr("base64"));
  });

  it("returns an empty array for a transaction without auth entries", () => {
    expect(getAuthEntriesFromTransaction(buildTx([]))).toEqual([]);
  });
});

describe("getImportedSignedEntryIndices", () => {
  const buildSignedEntry = async () =>
    (
      await authorizeInvocation({
        signer: Keypair.random(),
        validUntilLedgerSeq: 1_000_000,
        invocation: buildInvocation(),
        networkPassphrase: NETWORK,
        authV2: false,
      })
    ).toXdr("base64");

  it("reports an entry that was signed before Lab saw it", async () => {
    const entry = await buildSignedEntry();

    expect(
      getImportedSignedEntryIndices({
        authEntriesXdr: [entry],
        signedAuthEntriesXdr: [entry],
      }),
    ).toEqual([0]);
  });

  it("does not report an entry that Lab signed itself", async () => {
    const entry = await buildSignedEntry();
    const signedByLab = await buildSignedEntry();

    expect(
      getImportedSignedEntryIndices({
        authEntriesXdr: [entry],
        signedAuthEntriesXdr: [signedByLab],
      }),
    ).toEqual([]);
  });

  it("does not report an unsigned entry", () => {
    const unsigned = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: buildInvocation(),
    }).toXdr("base64");

    expect(
      getImportedSignedEntryIndices({
        authEntriesXdr: [unsigned],
        signedAuthEntriesXdr: [unsigned],
      }),
    ).toEqual([]);
  });

  it("ignores entries that are not signed at all", async () => {
    const entry = await buildSignedEntry();

    expect(
      getImportedSignedEntryIndices({
        authEntriesXdr: [entry],
        signedAuthEntriesXdr: [],
      }),
    ).toEqual([]);
  });
});

describe("replaceAuthEntries with a fee-bump transaction", () => {
  it("puts the signed entries into the inner transaction", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const inner = new TransactionBuilder(
      new Account(Keypair.random().publicKey(), "0"),
      { fee: BASE_FEE, networkPassphrase: NETWORK },
    )
      .addOperation(
        Operation.invokeHostFunction({
          func: xdr.HostFunction.hostFunctionTypeInvokeContract(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(
                "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
              ).toScAddress(),
              functionName: "transfer",
              args: [nativeToScVal("1", { type: "i128" })],
            }),
          ),
          auth: [
            new xdr.SorobanAuthorizationEntry({
              credentials:
                xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
              rootInvocation: buildInvocation(),
            }),
          ],
        }),
      )
      .setTimeout(30)
      .build();

    const feeBump = TransactionBuilder.buildFeeBumpTransaction(
      Keypair.random(),
      BASE_FEE,
      inner,
      NETWORK,
    );

    const result = replaceAuthEntries(feeBump, [signed.toXdr("base64")]);

    const envelope = xdr.TransactionEnvelope.fromXdr(result, "base64");
    const innerEnvelope = xdr.expectUnionVariant(
      envelope,
      "envelopeTypeTxFeeBump",
    ).feeBump.tx.innerTx;

    const op = xdr.expectUnionVariant(
      innerEnvelope.v1.tx.operations[0].body,
      "invokeHostFunction",
    ).invokeHostFunctionOp;

    expect(op.auth.map((entry) => entry.toXdr("base64"))).toEqual([
      signed.toXdr("base64"),
    ]);
  });
});

describe("auth entries survive an XDR round trip", () => {
  it("keeps the signed entries when the transaction is parsed again", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const tx = new TransactionBuilder(
      new Account(Keypair.random().publicKey(), "0"),
      { fee: BASE_FEE, networkPassphrase: NETWORK },
    )
      .addOperation(
        Operation.invokeHostFunction({
          func: xdr.HostFunction.hostFunctionTypeInvokeContract(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(
                "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
              ).toScAddress(),
              functionName: "transfer",
              args: [nativeToScVal("1", { type: "i128" })],
            }),
          ),
          auth: [signed],
        }),
      )
      .setTimeout(30)
      .build();

    const reparsed = TransactionBuilder.fromXdr(tx.toXDR(), NETWORK);
    const operation = reparsed.operations[0] as unknown as {
      auth: xdr.SorobanAuthorizationEntry[];
    };

    expect(operation.auth.map((entry) => entry.toXdr("base64"))).toEqual([
      signed.toXdr("base64"),
    ]);
  });
});
