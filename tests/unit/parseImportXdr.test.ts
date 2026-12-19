import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  authorizeInvocation,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";

import { parseImportXdr } from "@/helpers/parseImportXdr";

const NETWORK = Networks.TESTNET;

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

const buildSorobanTx = (auth: xdr.SorobanAuthorizationEntry[]) =>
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
    .build()
    .toXDR();

const buildClassicTx = () =>
  new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), {
    fee: BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      Operation.payment({
        destination: Keypair.random().publicKey(),
        asset: Asset.native(),
        amount: "1",
      }),
    )
    .setTimeout(30)
    .build()
    .toXDR();

const unsignedAddressEntry = () =>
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

const sourceAccountEntry = () =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: buildInvocation(),
  });

describe("parseImportXdr", () => {
  it("reports a classic transaction without auth entries", () => {
    const result = parseImportXdr(buildClassicTx(), NETWORK);

    expect(result.parsedTxType).toBe("classic");
    expect(result.hasAuthEntries).toBe(false);
    expect(result.hasUnsignedAuthEntries).toBe(false);
    expect(result.parseError).toBeNull();
  });

  it("reports an unsigned address auth entry", () => {
    const result = parseImportXdr(
      buildSorobanTx([unsignedAddressEntry()]),
      NETWORK,
    );

    expect(result.parsedTxType).toBe("soroban");
    expect(result.hasAuthEntries).toBe(true);
    expect(result.hasUnsignedAuthEntries).toBe(true);
  });

  it("reports a source-account credential as signed", () => {
    const result = parseImportXdr(
      buildSorobanTx([sourceAccountEntry()]),
      NETWORK,
    );

    expect(result.hasAuthEntries).toBe(true);
    expect(result.hasUnsignedAuthEntries).toBe(false);
  });

  it("reports an auth entry signed outside Lab as signed", async () => {
    const signed = await authorizeInvocation({
      signer: Keypair.random(),
      validUntilLedgerSeq: 1_000_000,
      invocation: buildInvocation(),
      networkPassphrase: NETWORK,
      authV2: false,
    });

    const result = parseImportXdr(buildSorobanTx([signed]), NETWORK);

    expect(result.hasAuthEntries).toBe(true);
    expect(result.hasUnsignedAuthEntries).toBe(false);
  });

  it("returns an empty result for an empty XDR", () => {
    const result = parseImportXdr("", NETWORK);

    expect(result.parsedTxType).toBeNull();
    expect(result.hasAuthEntries).toBe(false);
    expect(result.hasUnsignedAuthEntries).toBe(false);
  });

  it("returns a parse error for an invalid XDR", () => {
    const result = parseImportXdr("not-an-xdr", NETWORK);

    expect(result.parseError).toBeTruthy();
    expect(result.hasAuthEntries).toBe(false);
  });
});
