import { encodeMuxedContractAddress } from "@stellar/stellar-sdk";

import {
  getStellarAddressLink,
  isContractAddress,
} from "@/helpers/getStellarAddressLink";

const CONTRACT = "CBHQGTSBJWA54K67RSG3JPXSZY5IXIZ4FSLJM4PQ33FA3FYCU5YZV7MZ";
const ACCOUNT = "GDVOT2ALMUF3G54RBHNJUEV6LOAZCQQCARHEVNUPKGMVPWFC4PFN33QR";
const MUXED_CONTRACT = encodeMuxedContractAddress(CONTRACT, "42");
const ISSUE_MUXED_CONTRACT =
  "WA2GUKAHQSTTDBWJ3PL4DHYZGIW2VG7LO6WCKJFTF5DSQUZANGUS6AAAAAAAAAAAFI7SQ";

describe("isContractAddress", () => {
  it.each([
    ["a C contract", CONTRACT],
    ["a W muxed contract", MUXED_CONTRACT],
    ["the W muxed contract from issue #2298", ISSUE_MUXED_CONTRACT],
  ])("recognizes %s", (_label, value) => {
    expect(isContractAddress(value)).toBe(true);
  });

  it.each([
    ["a G account", ACCOUNT],
    ["an invalid address", "WABC"],
  ])("does not treat %s as a contract", (_label, value) => {
    expect(isContractAddress(value)).toBe(false);
  });
});

describe("getStellarAddressLink", () => {
  beforeEach(() => {
    (global as any).window = {
      location: { search: "?$=network$id=testnet;;" },
    };
  });

  afterEach(() => {
    delete (global as any).window;
  });

  it("links a W muxed contract to its base C contract", () => {
    const link = getStellarAddressLink({
      value: MUXED_CONTRACT,
      networkId: "testnet",
    });

    expect(link).toEqual({
      href: expect.stringContaining(CONTRACT),
      target: "_blank",
    });
    expect(link?.href).toContain("/smart-contracts/contract-explorer");
    expect(link?.href).not.toContain(MUXED_CONTRACT);
  });

  it("links the W muxed contract from issue #2298 to its base contract", () => {
    const link = getStellarAddressLink({
      value: ISSUE_MUXED_CONTRACT,
      networkId: "testnet",
    });

    expect(link?.target).toBe("_blank");
    expect(link?.href).toContain(
      "CA2GUKAHQSTTDBWJ3PL4DHYZGIW2VG7LO6WCKJFTF5DSQUZANGUS6QON",
    );
    expect(link?.href).not.toContain(ISSUE_MUXED_CONTRACT);
  });

  it("links a plain C contract to the contract explorer", () => {
    const link = getStellarAddressLink({
      value: CONTRACT,
      networkId: "testnet",
    });

    expect(link).toEqual({
      href: expect.stringContaining(CONTRACT),
      target: "_blank",
    });
  });

  it("links a G account to Stellar Expert", () => {
    expect(
      getStellarAddressLink({ value: ACCOUNT, networkId: "testnet" }),
    ).toEqual({
      href: `https://stellar.expert/explorer/testnet/account/${ACCOUNT}`,
    });
  });

  it("does not link a G account without a Stellar Expert network", () => {
    expect(
      getStellarAddressLink({ value: ACCOUNT, networkId: "custom" }),
    ).toBeNull();
  });
});
