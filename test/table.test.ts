// The paper as the GPU reads it: each pass tabulated over its exposure in
// stops, read with linear interpolation (paper.rs `PaperTable` and its test
// `the_table_reads_the_paper`, with the source's tolerances).

import { describe, expect, it } from "vitest";
import { GAMMA, curve } from "../src/paper";
import { MOST_LEFT_LOG, TABLE, paperTableData, printFromTable } from "../src/table";
import { halfRounded } from "./support/half";

const PAIRS: [number, number][] = [
  [0, 0],
  [1.5, -2],
  [-3, 3.5],
  [4, 4],
];

function worstAgainstExact(data: Float32Array): number {
  let worst = 0;
  for (const [soft, hard] of PAIRS) {
    const c = curve(soft, hard);
    for (let i = 0; i <= 450; i++) {
      const l = i === 0 ? 0 : 2 ** (-16 + (16 * i) / 400);
      const exact = c.eval(l);
      const fast = printFromTable(data, l, soft, hard) ** (1 / GAMMA);
      worst = Math.max(worst, Math.abs(exact - fast));
    }
  }
  return worst;
}

describe("the paper table", () => {
  it("is one row per pass, a size every WebGL2 GPU takes, as one float a texel", () => {
    const tex = paperTableData();
    expect(tex.format).toBe("r16f");
    expect(tex.width).toBe(TABLE.width);
    expect(tex.height).toBe(2);
    expect(tex.width).toBeLessThanOrEqual(2048);
    expect(tex.data).toBeInstanceOf(Float32Array);
    expect(tex.data.length).toBe(tex.width * tex.height);
  });

  it("reads the paper to under a thousandth of the print range", () => {
    expect(worstAgainstExact(paperTableData().data as Float32Array)).toBeLessThan(1e-3);
  });

  it("still does once the GPU holds it as half floats", () => {
    expect(worstAgainstExact(halfRounded(paperTableData().data as Float32Array))).toBeLessThan(1e-3);
  });

  it("runs from no silver to all of it, so its ends hold beyond the range", () => {
    const d = paperTableData().data as Float32Array;
    const w = TABLE.width;
    const share = (v: number) => 2 ** -v;
    expect(share(d[0])).toBeGreaterThan(1 - 1e-5);
    expect(share(d[w])).toBeGreaterThan(1 - 1e-5);
    expect(share(d[w - 1])).toBeLessThan(1e-5);
    expect(share(d[2 * w - 1])).toBeLessThan(1e-5);
    expect(Math.max(...d)).toBeLessThanOrEqual(MOST_LEFT_LOG);
  });

  it("prints a clear negative black and keeps every value in range", () => {
    const d = paperTableData().data as Float32Array;
    expect(printFromTable(d, 0, 0, 0)).toBe(0);
    expect(printFromTable(d, -0.3, 0, 0)).toBe(0);
    for (const l of [1e-9, 0.01, 0.18, 1, 4, 1e6]) {
      const v = printFromTable(d, l, 0, 0);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
