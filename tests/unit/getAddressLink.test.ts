import { Account, encodeMuxedContractAddress, MuxedAccount } from "@stellar/stellar-sdk";

import { getAddressLink } from "../../src/helpers/getAddressLink";

const ACCOUNT = "GDVOT2ALMUF3G54RBHNJUEV6LOAZCQQCARHEVNUPKGMVPWFC4PFN33QR";
const CONTRACT = "CBHQGTSBJWA54K67RSG3JPXSZY5IXIZ4FSLJM4PQ33FA3FYCU5YZV7MZ";
const MUXED_ACCOUNT = new MuxedAccount(new Account(ACCOUNT, "0"), "2").accountId();
const MUXED_CONTRACT = encodeMuxedContractAddress(CONTRACT, "42");

// buildContractExplorerHref reads window.location.search.
(globalThis as any).window = { location: { search: "" } };

describe("getAddressLink", () => {
  it("links a muxed contract by its base contract address", () => {
    const link = getAddressLink(MUXED_CONTRACT, "testnet");

    expect(link?.isContract).toBe(true);
    expect(link?.href).toContain(CONTRACT);
    expect(link?.href).not.toContain("/account/");
  });

  it("links a plain contract to the contract explorer", () => {
    const link = getAddressLink(CONTRACT, "testnet");

    expect(link?.isContract).toBe(true);
    expect(link?.href).toContain(CONTRACT);
  });

  it("links a G account to Stellar Expert", () => {
    expect(getAddressLink(ACCOUNT, "testnet")).toEqual({
      href: `https://stellar.expert/explorer/testnet/account/${ACCOUNT}`,
      isContract: false,
    });
    expect(getAddressLink(ACCOUNT, "mainnet")?.href).toBe(
      `https://stellar.expert/explorer/public/account/${ACCOUNT}`,
    );
  });

  it("links an M muxed account as an account", () => {
    expect(getAddressLink(MUXED_ACCOUNT, "testnet")).toEqual({
      href: `https://stellar.expert/explorer/testnet/account/${MUXED_ACCOUNT}`,
      isContract: false,
    });
  });

  it("returns null on networks without a Stellar Expert page", () => {
    expect(getAddressLink(CONTRACT, "futurenet")).toBeNull();
    expect(getAddressLink(MUXED_CONTRACT, "custom")).toBeNull();
  });
});
