import { scaleAmount } from "@/helpers/scaleAmount";

describe("scaleAmount", () => {
  it("scales a whole number", () => {
    expect(scaleAmount("15000000", 0)).toBe("15000000");
    expect(scaleAmount("15000000", 7)).toBe("150000000000000");
  });

  it("scales a decimal amount", () => {
    expect(scaleAmount("1.5", 7)).toBe("15000000");
    expect(scaleAmount("1.5", 6)).toBe("1500000");
    expect(scaleAmount("0.0000001", 7)).toBe("1");
  });

  it("treats a missing fraction as zeros", () => {
    expect(scaleAmount("1.", 7)).toBe("10000000");
    expect(scaleAmount("1", 7)).toBe("10000000");
  });

  it("scales a negative amount", () => {
    expect(scaleAmount("-1.5", 7)).toBe("-15000000");
    expect(scaleAmount("-0.0", 7)).toBe("0");
  });

  it("keeps the precision of an amount beyond the safe integer range", () => {
    expect(scaleAmount("123456789012345678901234567890", 0)).toBe(
      "123456789012345678901234567890",
    );
    expect(scaleAmount("123456789.123456789", 9)).toBe(
      "123456789123456789",
    );
  });

  it("returns an empty string for an empty value", () => {
    expect(scaleAmount("", 7)).toBe("");
    expect(scaleAmount("   ", 7)).toBe("");
  });

  it("returns null when the value has more decimals than the scale allows", () => {
    expect(scaleAmount("1.5", 0)).toBeNull();
    expect(scaleAmount("1.23456789", 7)).toBeNull();
  });

  it("returns null for a value that isn't a number", () => {
    expect(scaleAmount("abc", 7)).toBeNull();
    expect(scaleAmount("1.2.3", 7)).toBeNull();
    expect(scaleAmount(".", 7)).toBeNull();
    expect(scaleAmount("1e5", 7)).toBeNull();
  });
});
