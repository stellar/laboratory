import {
  Account,
  Asset,
  Keypair,
  Networks,
  Operation,
  SorobanDataBuilder,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import { getFeeBumpFees } from "../../src/helpers/getFeeBumpFees";

const PASSPHRASE = Networks.TESTNET;
const SOURCE = Keypair.random().publicKey();
const FEE_SOURCE = Keypair.random().publicKey();

const buildInnerTx = ({
  fee,
  resourceFee,
}: {
  fee: string;
  resourceFee?: string;
}) => {
  const builder = new TransactionBuilder(new Account(SOURCE, "1"), {
    fee,
    networkPassphrase: PASSPHRASE,
  })
    .addOperation(
      resourceFee
        ? Operation.extendFootprintTtl({ extendTo: 1000 })
        : Operation.payment({
            destination: FEE_SOURCE,
            asset: Asset.native(),
            amount: "1",
          }),
    )
    .setTimeout(0);

  if (resourceFee) {
    builder.setSorobanData(
      new SorobanDataBuilder().setResourceFee(resourceFee).build(),
    );
  }

  return builder.build();
};

const feeBumpXdr = (innerTx: ReturnType<typeof buildInnerTx>) =>
  TransactionBuilder.buildFeeBumpTransaction(
    FEE_SOURCE,
    "100",
    innerTx,
    PASSPHRASE,
  )
    .toEnvelope()
    .toXdr("base64");

describe("getFeeBumpFees()", () => {
  it("returns base fee times (operations + 1) for a classic inner transaction", () => {
    expect(
      getFeeBumpFees({
        feeBumpXdr: feeBumpXdr(buildInnerTx({ fee: "100" })),
        networkPassphrase: PASSPHRASE,
      }),
    ).toEqual({ maxFee: "200", innerResourceFee: null });
  });

  it("includes the inner Soroban resource fee", () => {
    expect(
      getFeeBumpFees({
        feeBumpXdr: feeBumpXdr(
          buildInnerTx({ fee: "100", resourceFee: "5000000" }),
        ),
        networkPassphrase: PASSPHRASE,
      }),
    ).toEqual({ maxFee: "5000200", innerResourceFee: "5000000" });
  });

  it("returns null for a transaction that is not a fee bump", () => {
    expect(
      getFeeBumpFees({
        feeBumpXdr: buildInnerTx({ fee: "100" }).toXDR(),
        networkPassphrase: PASSPHRASE,
      }),
    ).toBeNull();
  });

  it("returns null for invalid XDR", () => {
    expect(
      getFeeBumpFees({ feeBumpXdr: "not xdr", networkPassphrase: PASSPHRASE }),
    ).toBeNull();
  });
});
