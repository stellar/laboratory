import {
  getEndpointErrorCode,
  getFriendbotErrorCode,
  getSimulationErrorCode,
  getSubmitHorizonErrorCode,
  getSubmitRpcErrorCode,
} from "@/metrics/errorCodes";
import { FriendbotError } from "@/query/useFriendBot";

describe("getSimulationErrorCode", () => {
  it("extracts the host error type and code", () => {
    expect(
      getSimulationErrorCode(
        'HostError: Error(Contract, #6)\n\nEvent log (newest first):\n   0: [Diagnostic Event] contract:CAB..., topics:[error, Error(Contract, #6)], data:"GABC..."',
      ),
    ).toBe("HostError: Error(Contract, #6)");
  });

  it("extracts non-numeric host error codes", () => {
    expect(
      getSimulationErrorCode("HostError: Error(Auth, InvalidAction)"),
    ).toBe("HostError: Error(Auth, InvalidAction)");
  });

  it("normalizes whitespace in the host error", () => {
    expect(getSimulationErrorCode("HostError:   Error(Contract,#6)")).toBe(
      "HostError: Error(Contract, #6)",
    );
  });

  it("omits the prefix when there is no HostError", () => {
    expect(getSimulationErrorCode("Error(Contract, #6)")).toBe(
      "Error(Contract, #6)",
    );
  });

  it("formats JSON-RPC errors", () => {
    expect(
      getSimulationErrorCode({ code: -32602, message: "invalid params" }),
    ).toBe("rpc -32602");
  });

  it("reads thrown errors", () => {
    expect(
      getSimulationErrorCode(
        new Error("HostError: Error(Budget, ExceededLimit)"),
      ),
    ).toBe("HostError: Error(Budget, ExceededLimit)");
  });

  it("returns unknown for free text", () => {
    expect(getSimulationErrorCode("Failed to fetch")).toBe("unknown");
    expect(getSimulationErrorCode(undefined)).toBe("unknown");
  });
});

describe("getSubmitRpcErrorCode", () => {
  const wrap = (inner: unknown) => ({
    status: "ERROR",
    result: { status: "ERROR", errorResult: inner },
  });

  it("returns the result code for void results", () => {
    expect(
      getSubmitRpcErrorCode(
        wrap({
          status: "ERROR",
          result: {
            errorResult: { fee_charged: "100", result: "tx_bad_seq" },
          },
        }),
      ),
    ).toBe("tx_bad_seq");
  });

  it("returns the result code for results with a body", () => {
    expect(
      getSubmitRpcErrorCode(
        wrap({
          status: "ERROR",
          result: {
            errorResult: {
              fee_charged: "100",
              result: { tx_failed: [{ op_inner: {} }] },
            },
          },
        }),
      ),
    ).toBe("tx_failed");
  });

  it("falls back to the RPC status", () => {
    expect(getSubmitRpcErrorCode(wrap({ status: "TIMEOUT", result: {} }))).toBe(
      "TIMEOUT",
    );
  });

  it("returns unknown for thrown exceptions", () => {
    expect(getSubmitRpcErrorCode(wrap(new Error("boom")))).toBe("unknown");
  });
});

describe("getSubmitHorizonErrorCode", () => {
  it("returns the transaction result code", () => {
    expect(
      getSubmitHorizonErrorCode({
        response: {
          status: 400,
          data: { extras: { result_codes: { transaction: "tx_failed" } } },
        },
      }),
    ).toBe("tx_failed");
  });

  it("falls back to the HTTP status", () => {
    expect(getSubmitHorizonErrorCode({ response: { status: 504 } })).toBe(
      "http 504",
    );
  });

  it("returns unknown without a response", () => {
    expect(getSubmitHorizonErrorCode(new Error("Network Error"))).toBe(
      "unknown",
    );
  });
});

describe("getFriendbotErrorCode", () => {
  it.each([
    "no rpc",
    "no friendbot url",
    "unreachable",
    "already funded",
    "not confirmed",
    "failed",
  ] as const)("returns the %s code", (code) => {
    expect(getFriendbotErrorCode(new FriendbotError(code, "message"))).toBe(
      code,
    );
  });

  it("ignores the message text", () => {
    expect(
      getFriendbotErrorCode(new FriendbotError("failed", "already funded")),
    ).toBe("failed");
  });

  it("returns failed for other errors", () => {
    expect(getFriendbotErrorCode(new Error("Unable to reach"))).toBe("failed");
    expect(getFriendbotErrorCode(undefined)).toBe("failed");
  });
});

describe("getEndpointErrorCode", () => {
  it("returns undefined on success", () => {
    expect(
      getEndpointErrorCode({ isError: false, json: { result: {} } }, null),
    ).toBeUndefined();
  });

  it("returns network for query errors", () => {
    expect(getEndpointErrorCode(undefined, new Error("Failed"))).toBe(
      "network",
    );
  });

  it("returns the JSON-RPC error code", () => {
    expect(
      getEndpointErrorCode(
        { isError: false, json: { error: { code: -32601 } } },
        null,
      ),
    ).toBe("rpc -32601");
  });

  it("returns the Horizon HTTP status", () => {
    expect(
      getEndpointErrorCode({ isError: true, json: { status: 404 } }, null),
    ).toBe("http 404");
  });
});
