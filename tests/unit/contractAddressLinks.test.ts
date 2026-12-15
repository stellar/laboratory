import {
  Account,
  encodeMuxedContractAddress,
  MuxedAccount,
} from "@stellar/stellar-sdk";

import {
  getStellarAddressLink,
  getStellarAddressType,
} from "../../src/helpers/getStellarAddressLink";
import { parseContractIdInput } from "../../src/helpers/parseContractIdInput";

const ACCOUNT = "GDVOT2ALMUF3G54RBHNJUEV6LOAZCQQCARHEVNUPKGMVPWFC4PFN33QR";
const CONTRACT = "CA2GUKAHQSTTDBWJ3PL4DHYZGIW2VG7LO6WCKJFTF5DSQUZANGUS6QON";
const MUXED_CONTRACT =
  "WA2GUKAHQSTTDBWJ3PL4DHYZGIW2VG7LO6WCKJFTF5DSQUZANGUS6AAAAAAAAAAAFI7SQ";
const MUXED_ACCOUNT = new MuxedAccount(
  new Account(ACCOUNT, "0"),
  "2",
).accountId();

describe("getStellarAddressType", () => {
  it.each([
    ["a muxed contract (W...)", MUXED_CONTRACT, "muxed contract"],
    ["a contract (C...)", CONTRACT, "contract"],
    ["a muxed account (M...)", MUXED_ACCOUNT, "muxed account"],
    ["an account (G...)", ACCOUNT, "account"],
  ])("names %s", (_, value, expected) => {
    expect(getStellarAddressType(value)).toBe(expected);
  });
});

describe("getStellarAddressLink", () => {
  it.each(["testnet", "mainnet", "futurenet", "custom"] as const)(
    "links a contract (C...) to Contract Explorer on %s",
    (networkId) => {
      expect(getStellarAddressLink(CONTRACT, networkId)).toEqual({
        type: "contract",
        contractId: CONTRACT,
      });
    },
  );

  it("passes a muxed contract (W...) to Contract Explorer as is", () => {
    expect(getStellarAddressLink(MUXED_CONTRACT, "testnet")).toEqual({
      type: "contract",
      contractId: MUXED_CONTRACT,
    });
  });

  it.each([
    ["testnet", "testnet"],
    ["mainnet", "public"],
  ] as const)("links an account to Stellar Expert on %s", (networkId, se) => {
    expect(getStellarAddressLink(ACCOUNT, networkId)).toEqual({
      type: "account",
      href: `https://stellar.expert/explorer/${se}/account/${ACCOUNT}`,
    });
  });

  it("links a muxed account (M...) to Stellar Expert", () => {
    expect(getStellarAddressLink(MUXED_ACCOUNT, "testnet")).toEqual({
      type: "account",
      href: `https://stellar.expert/explorer/testnet/account/${MUXED_ACCOUNT}`,
    });
  });

  it.each(["futurenet", "custom"] as const)(
    "doesn't link an account on %s",
    (networkId) => {
      expect(getStellarAddressLink(ACCOUNT, networkId)).toBeNull();
    },
  );
});

describe("parseContractIdInput", () => {
  it("loads the base contract of a muxed contract (W...) and returns its muxed ID", () => {
    expect(parseContractIdInput(MUXED_CONTRACT)).toEqual({
      contractId: CONTRACT,
      muxedId: "42",
    });
  });

  it("reads the largest muxed ID", () => {
    const muxed = encodeMuxedContractAddress(CONTRACT, "18446744073709551615");

    expect(parseContractIdInput(muxed)).toEqual({
      contractId: CONTRACT,
      muxedId: "18446744073709551615",
    });
  });

  it.each([
    ["a contract (C...)", CONTRACT],
    ["an empty value", ""],
    ["a partial W... address", MUXED_CONTRACT.slice(0, 20)],
    ["an account", ACCOUNT],
  ])("returns %s as is", (_label, value) => {
    expect(parseContractIdInput(value)).toEqual({
      contractId: value,
      muxedId: null,
    });
  });
});
