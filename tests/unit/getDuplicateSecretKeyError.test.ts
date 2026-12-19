import { getDuplicateSecretKeyError } from "@/validate/methods/getDuplicateSecretKeyError";

const KEY_A = "SBA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ";
const KEY_B = "SDG6QOZ6C5CMXXH3R3J5KP5WJHNAHWJFTKPFGSK3DW2W2PQV3W2K2Z";

describe("getDuplicateSecretKeyError", () => {
  it("returns false for an empty value", () => {
    expect(getDuplicateSecretKeyError("", 0, ["", ""])).toBe(false);
  });

  it("returns false when the key is used once", () => {
    expect(getDuplicateSecretKeyError(KEY_A, 0, [KEY_A, ""])).toBe(false);
  });

  it("returns false for the same key in the same row", () => {
    expect(getDuplicateSecretKeyError(KEY_A, 0, [KEY_A])).toBe(false);
  });

  it("returns an error when the key is used in another row", () => {
    expect(getDuplicateSecretKeyError(KEY_A, 1, [KEY_A, KEY_A])).toBe(
      "This secret key is already used in another row. Please use a different secret key.",
    );
  });

  it("ignores empty rows", () => {
    expect(getDuplicateSecretKeyError(KEY_A, 0, [KEY_A, ""])).toBe(false);
    expect(getDuplicateSecretKeyError("", 1, [KEY_A, ""])).toBe(false);
  });

  it("allows different keys next to each other", () => {
    expect(getDuplicateSecretKeyError(KEY_A, 0, [KEY_A, KEY_B])).toBe(false);
    expect(getDuplicateSecretKeyError(KEY_B, 1, [KEY_A, KEY_B])).toBe(false);
  });
});
