import {
  ED25519_SIZES,
  formatMlDsaLabel,
  getMlDsaInfoFromSize,
  getMlDsaParameterSetFromShortName,
  ML_DSA_PARAMETER_SETS,
} from "@/helpers/mlDsa";

describe("getMlDsaInfoFromSize", () => {
  it.each(ML_DSA_PARAMETER_SETS)(
    "identifies a $parameterSet public key by its size",
    ({ parameterSet, publicKeySize }) => {
      expect(getMlDsaInfoFromSize(publicKeySize)).toEqual({
        parameterSet,
        kind: "public key",
        size: publicKeySize,
      });
    },
  );

  it.each(ML_DSA_PARAMETER_SETS)(
    "identifies a $parameterSet signature by its size",
    ({ parameterSet, signatureSize }) => {
      expect(getMlDsaInfoFromSize(signatureSize)).toEqual({
        parameterSet,
        kind: "signature",
        size: signatureSize,
      });
    },
  );

  it("does not treat Ed25519 material as ML-DSA", () => {
    expect(getMlDsaInfoFromSize(ED25519_SIZES.publicKeySize)).toBeNull();
    expect(getMlDsaInfoFromSize(ED25519_SIZES.signatureSize)).toBeNull();
  });

  it("returns null for sizes that are not an ML-DSA parameter set", () => {
    expect(getMlDsaInfoFromSize(0)).toBeNull();
    expect(getMlDsaInfoFromSize(1)).toBeNull();
    expect(getMlDsaInfoFromSize(1311)).toBeNull();
    expect(getMlDsaInfoFromSize(9999)).toBeNull();
    expect(getMlDsaInfoFromSize(1312.5)).toBeNull();
  });

  it("does not confuse a public key size with a signature size", () => {
    // ML-DSA-44 public key (1312) vs ML-DSA-87 public key (2592)
    expect(getMlDsaInfoFromSize(2592)?.kind).toBe("public key");
    expect(getMlDsaInfoFromSize(2420)?.kind).toBe("signature");
  });
});

describe("getMlDsaParameterSetFromShortName", () => {
  it.each(ML_DSA_PARAMETER_SETS)(
    "resolves the $shortName credential type",
    ({ parameterSet, shortName }) => {
      expect(getMlDsaParameterSetFromShortName(shortName)).toBe(parameterSet);
    },
  );

  it("returns null for an unknown credential type", () => {
    expect(getMlDsaParameterSetFromShortName("Ed25519")).toBeNull();
    expect(getMlDsaParameterSetFromShortName("")).toBeNull();
  });
});

describe("formatMlDsaLabel", () => {
  it("formats the parameter set, kind and size", () => {
    expect(
      formatMlDsaLabel({
        parameterSet: "ML-DSA-87",
        kind: "signature",
        size: 4627,
      }),
    ).toBe("ML-DSA-87 signature · 4,627 bytes");
  });
});
