import { Address, Keypair, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { getDeployedContractId } from "@/helpers/getDeployedContractId";

const DEPLOYED_CONTRACT =
  "CA6PUJLBYKZKUEKLZJMKBZLEKP2OTHANDEOWSFF44FTSYLKQPIICCJBE";

describe("getDeployedContractId", () => {
  it("returns the contract address from the return value", () => {
    expect(
      getDeployedContractId(Address.fromString(DEPLOYED_CONTRACT).toScVal()),
    ).toBe(DEPLOYED_CONTRACT);
  });

  it("returns null when there is no return value", () => {
    expect(getDeployedContractId(undefined)).toBeNull();
  });

  it("returns null when the return value is not an address", () => {
    expect(getDeployedContractId(xdr.ScVal.scvVoid())).toBeNull();
    expect(getDeployedContractId(nativeToScVal(1, { type: "u32" }))).toBeNull();
  });

  it("returns null when the return value is an account address", () => {
    const account = Keypair.random().publicKey();

    expect(
      getDeployedContractId(Address.fromString(account).toScVal()),
    ).toBeNull();
  });
});
