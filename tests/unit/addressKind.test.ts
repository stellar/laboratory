import { AddressKind, getAddressKind } from "@/helpers/addressKind";

const ACCOUNT = "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ";
const CONTRACT = "CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQGAXE";
const MUXED_CONTRACT =
  "WA2GUKAHQSTTDBWJ3PL4DHYZGIW2VG7LO6WCKJFTF5DSQUZANGUS6AAAAAAAAAAAFI7SQ";

describe("getAddressKind", () => {
  it("classifies a classic account", () => {
    expect(getAddressKind(ACCOUNT)).toBe(AddressKind.Account);
  });

  it("classifies a contract", () => {
    expect(getAddressKind(CONTRACT)).toBe(AddressKind.Contract);
  });

  it("classifies a muxed contract as a muxed contract, not a contract", () => {
    expect(getAddressKind(MUXED_CONTRACT)).toBe(AddressKind.MuxedContract);
  });

  it("falls back to an account for anything that is not an address", () => {
    expect(getAddressKind("not-an-address")).toBe(AddressKind.Account);
    expect(getAddressKind("")).toBe(AddressKind.Account);
  });
});
