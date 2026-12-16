import { LOCAL_STORAGE_SAVED_WALLET } from "@/constants/settings";
import { localStorageSavedWallet } from "@/helpers/localStorageSavedWallet";

const store = new Map<string, string>();

const saveRaw = (id: string) =>
  store.set(
    LOCAL_STORAGE_SAVED_WALLET,
    JSON.stringify({ id, network: { id: "testnet", label: "Testnet" } }),
  );

describe("localStorageSavedWallet.get", () => {
  beforeAll(() => {
    // jest runs in the node environment, which has no localStorage
    (global as unknown as { localStorage: Partial<Storage> }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };
  });

  beforeEach(() => store.clear());

  it("returns null when nothing is saved", () => {
    expect(localStorageSavedWallet.get()).toBeNull();
  });

  it("maps the Freighter id saved by kit v2 to the Varial id kit v3 uses", () => {
    saveRaw("freighter");

    expect(localStorageSavedWallet.get()).toEqual({
      id: "varial",
      network: { id: "testnet", label: "Testnet" },
    });
  });

  it("leaves current wallet ids unchanged", () => {
    saveRaw("wallet_connect");

    expect(localStorageSavedWallet.get()?.id).toBe("wallet_connect");
  });
});
