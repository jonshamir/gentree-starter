import { describe, expect, it } from "vitest";
import { fixture } from "@shared/family/fixture";
import { readUrlState, withUrlState, writeUrlState } from "./urlState";

describe("url state", () => {
  it("drops unknown ids from a deep link", () => {
    expect(readUrlState("?focus=nobody&sel=nobody", fixture)).toEqual({
      focusId: null,
      selection: { mode: "path", ids: [] },
    });
  });

  it("drops prototype-key ids from a deep link", () => {
    expect(
      readUrlState("?focus=constructor&sel=toString,__proto__", fixture),
    ).toEqual({ focusId: null, selection: { mode: "path", ids: [] } });
  });

  it("round-trips write then read", () => {
    const state = {
      focusId: "dad",
      selection: { mode: "manual" as const, ids: ["mum", "child"] },
    };
    const search = writeUrlState(state);
    expect(search).toBe("?focus=dad&sel=mum,child&mode=manual");
    expect(readUrlState(search, fixture)).toEqual(state);
  });

  it("leaves out empty parts", () => {
    expect(
      writeUrlState({ focusId: null, selection: { mode: "path", ids: [] } }),
    ).toBe("");
  });

  it("keeps other parameters when it writes the state", () => {
    const state = {
      focusId: "dad",
      selection: { mode: "path" as const, ids: ["mum"] },
    };
    expect(withUrlState("?fixture&focus=old&mode=manual", state)).toBe(
      "?fixture=&focus=dad&sel=mum",
    );
    expect(
      withUrlState("?fixture", {
        focusId: null,
        selection: { mode: "path", ids: [] },
      }),
    ).toBe("?fixture=");
  });
});
