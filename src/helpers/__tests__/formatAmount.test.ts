import { formatAmount } from "../formatAmount";

describe("formatAmount", () => {
  it("respects precision = 0 instead of falling back to defaults", () => {
    expect(formatAmount(10, 0)).toBe("10");
    expect(formatAmount(1234.56, 0)).toBe("1,235");
  });

  it("uses default fraction digit bounds when precision is omitted", () => {
    expect(formatAmount(10)).toBe("10.0");
    expect(formatAmount(1.2345678)).toBe("1.2345678");
  });
});
