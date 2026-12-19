import { StrKey } from "@stellar/stellar-sdk";

import {
  getSignerHashFormatHint,
  parseSignerHash,
} from "@/helpers/parseSignerHash";
import { getOptionsSignerError } from "@/validate/methods/getOptionsSignerError";

const HASH_HEX =
  "6a2b1fd5c0b9c2f5e4a5c1d7e8f90123456789abcdef0123456789abcdef0123";
const HASH = Buffer.from(HASH_HEX, "hex");
const HASH_BASE64 = HASH.toString("base64");
const PRE_AUTH_TX_STRKEY = StrKey.encodePreAuthTx(HASH);
const SHA256_HASH_STRKEY = StrKey.encodeSha256Hash(HASH);

describe("parseSignerHash", () => {
  it.each(["preAuthTx", "sha256Hash"] as const)(
    "reads a hexadecimal %s hash",
    (type) => {
      expect(parseSignerHash(type, HASH_HEX)).toEqual(HASH);
      expect(parseSignerHash(type, HASH_HEX.toUpperCase())).toEqual(HASH);
    },
  );

  it.each(["preAuthTx", "sha256Hash"] as const)(
    "reads a base64 %s hash",
    (type) => {
      expect(parseSignerHash(type, HASH_BASE64)).toEqual(HASH);
    },
  );

  it("reads a pre-authorized transaction StrKey (T…)", () => {
    expect(parseSignerHash("preAuthTx", PRE_AUTH_TX_STRKEY)).toEqual(HASH);
  });

  it("reads a sha256 hash StrKey (X…)", () => {
    expect(parseSignerHash("sha256Hash", SHA256_HASH_STRKEY)).toEqual(HASH);
  });

  it("ignores surrounding whitespace", () => {
    expect(parseSignerHash("preAuthTx", ` ${PRE_AUTH_TX_STRKEY}\n`)).toEqual(
      HASH,
    );
  });

  it("rejects a StrKey of the other signer type", () => {
    expect(parseSignerHash("preAuthTx", SHA256_HASH_STRKEY)).toBeNull();
    expect(parseSignerHash("sha256Hash", PRE_AUTH_TX_STRKEY)).toBeNull();
  });

  it.each([
    ["empty", ""],
    ["too short hex", HASH_HEX.slice(2)],
    ["non-hex characters", `${HASH_HEX.slice(1)}z`],
    ["base64 of the wrong length", Buffer.alloc(31).toString("base64")],
    ["a public key", StrKey.encodeEd25519PublicKey(HASH)],
    ["a StrKey with a bad checksum", `${PRE_AUTH_TX_STRKEY.slice(0, -1)}A`],
  ])("rejects %s", (_, value) => {
    expect(parseSignerHash("preAuthTx", value)).toBeNull();
  });
});

describe("getOptionsSignerError", () => {
  it.each([HASH_HEX, HASH_BASE64, PRE_AUTH_TX_STRKEY])(
    "accepts a pre-authorized transaction hash %s",
    (key) => {
      expect(
        getOptionsSignerError({ type: "preAuthTx", key, weight: "1" }),
      ).toBe(false);
    },
  );

  it.each([HASH_HEX, HASH_BASE64, SHA256_HASH_STRKEY])(
    "accepts a sha256 hash %s",
    (key) => {
      expect(
        getOptionsSignerError({ type: "sha256Hash", key, weight: "1" }),
      ).toBe(false);
    },
  );

  it("explains the accepted encodings for an invalid hash", () => {
    expect(
      getOptionsSignerError({ type: "preAuthTx", key: "abc", weight: "1" }),
    ).toEqual({ key: getSignerHashFormatHint("preAuthTx") });
  });
});
