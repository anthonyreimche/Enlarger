import * as params from "../src/params";
import { describe, expect, it } from "vitest";
import {
  DEFAULTS,
  FIELDS,
  STAGE,
  deriveAll,
  modeKeys,
  readParams,
  resetPatch,
  type Params,
} from "../src/params";

const set: Params = { mode: 2, monoFilter: 4, plateFilters: 1, red: 0.5, blue: -0.25, soft: -0.4, hard: 0.75 };

describe("params", () => {
  it("rest with the print off, the base exposure and no filter", () => {
    expect(DEFAULTS).toEqual({ mode: 0, monoFilter: 0, plateFilters: 0, red: 0, blue: 0, soft: 0, hard: 0 });
    expect(readParams({})).toEqual(DEFAULTS);
  });

  it("round-trip through the bag", () => {
    expect(readParams(deriveAll(set))).toEqual(set);
  });

  it("write the mode to both stages", () => {
    const patch = deriveAll(set);
    for (const k of modeKeys()) expect(patch[k]).toBe(2);
    expect(modeKeys()).toEqual([`${STAGE.taking}.mode`, `${STAGE.paper}.mode`]);
  });

  it("hold foreign values to their ranges and whole numbers", () => {
    const bag = {
      [`${STAGE.paper}.mode`]: 7,
      [`${STAGE.taking}.monoFilter`]: 2.6,
      [`${STAGE.taking}.red`]: 9,
      [`${STAGE.paper}.soft`]: "x",
      [`${STAGE.paper}.hard`]: Number.NaN,
    };
    expect(readParams(bag)).toEqual({ ...DEFAULTS, mode: 2, monoFilter: 3, red: 2 });
  });

  it("read the paper's mode, else the taking stage's", () => {
    expect(readParams({ [`${STAGE.taking}.mode`]: 1 }).mode).toBe(1);
    expect(readParams({ [`${STAGE.taking}.mode`]: 1, [`${STAGE.paper}.mode`]: 2 }).mode).toBe(2);
  });

  it("keep one source of truth: no repair of a bag's modes", () => {
    expect("repairPatch" in params).toBe(false);
  });

  it("reset every key", () => {
    expect(Object.keys(resetPatch()).sort()).toEqual(
      [...FIELDS.filter((f) => f.param !== "mode").map((f) => `${STAGE[f.stage]}.${f.key}`), ...modeKeys()].sort(),
    );
    expect(readParams(resetPatch())).toEqual(DEFAULTS);
  });
});
