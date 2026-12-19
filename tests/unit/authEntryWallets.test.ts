import { canSignAuthEntry } from "@/helpers/authEntryWallets";
import { secretKeyMatchesAddress } from "@/helpers/sorobanAuthUtils";
import { Keypair } from "@stellar/stellar-sdk";

describe("canSignAuthEntry", () => {
  it("accepts the wallets that implement the kit's signAuthEntry", () => {
    expect(canSignAuthEntry("freighter")).toBe(true);
    expect(canSignAuthEntry("cactuslink")).toBe(true);
    expect(canSignAuthEntry("hana")).toBe(true);
    expect(canSignAuthEntry("hot-wallet")).toBe(true);
    expect(canSignAuthEntry("wallet_connect")).toBe(true);
  });

  it("rejects the wallets that don't implement it", () => {
    expect(canSignAuthEntry("albedo")).toBe(false);
    expect(canSignAuthEntry("xbull")).toBe(false);
    expect(canSignAuthEntry("fordefi")).toBe(false);
    expect(canSignAuthEntry("lobstr")).toBe(false);
    expect(canSignAuthEntry("rabet")).toBe(false);
    expect(canSignAuthEntry("LEDGER")).toBe(false);
  });

  it("rejects an unknown or missing wallet", () => {
    expect(canSignAuthEntry(undefined)).toBe(false);
    expect(canSignAuthEntry(null)).toBe(false);
    expect(canSignAuthEntry("")).toBe(false);
    expect(canSignAuthEntry("something-else")).toBe(false);
  });
});

describe("secretKeyMatchesAddress", () => {
  const keypair = Keypair.random();

  it("matches the key with its own address", () => {
    expect(
      secretKeyMatchesAddress(keypair.secret(), keypair.publicKey()),
    ).toBe(true);
  });

  it("doesn't match a key with another address", () => {
    expect(
      secretKeyMatchesAddress(keypair.secret(), Keypair.random().publicKey()),
    ).toBe(false);
  });

  it("doesn't match without an address", () => {
    expect(secretKeyMatchesAddress(keypair.secret(), null)).toBe(false);
  });

  it("doesn't match an invalid secret key", () => {
    expect(
      secretKeyMatchesAddress("not-a-secret-key", keypair.publicKey()),
    ).toBe(false);
  });
});
