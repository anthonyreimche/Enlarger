// The whole print of a pixel as the two stages make it: what the GPU suite
// holds the stages to, and what a photo looks like when the print is turned on.

import { describe, expect, it } from "vitest";
import { CLIP_DENSITY, DMAX, GREY, GREY_DENSITY } from "../src/paper";
import { DEFAULTS, MODE } from "../src/params";
import { printPixel } from "../src/print";
import { paperTableData } from "../src/table";

const data = paperTableData().data as Float32Array;
const relative = (density: number) => (10 ** -density - 10 ** -DMAX) / (1 - 10 ** -DMAX);

describe("a pixel's print", () => {
  it("is the photo itself while the print is off", () => {
    expect(printPixel(data, [0.6, -0.2, 3], { ...DEFAULTS, mode: MODE.off, red: 1 })).toEqual([0.6, -0.2, 3]);
  });

  it("at the base print keeps the grey card a mid-grey and the clip a textured white", () => {
    const mono = { ...DEFAULTS, mode: MODE.mono };
    const grey = printPixel(data, [GREY, GREY, GREY], mono);
    expect(grey[0]).toBeCloseTo(relative(GREY_DENSITY), 3);
    expect(grey[0]).toBeGreaterThan(0.19);
    expect(grey[0]).toBeLessThan(0.22);
    expect(printPixel(data, [1, 1, 1], mono)[0]).toBeCloseTo(relative(CLIP_DENSITY), 3);
    expect(printPixel(data, [0, 0, 0], mono)).toEqual([0, 0, 0]);
  });

  it("prints a grey scale lighter as the scene gets lighter, in grey, from the paper's black up", () => {
    for (const mode of [MODE.mono, MODE.plate]) {
      let last = -1;
      for (let i = 0; i <= 200; i++) {
        const l = 2 ** (-12 + i * 0.07);
        const [r, g, b] = printPixel(data, [l, l, l], { ...DEFAULTS, mode });
        expect(g).toBeGreaterThanOrEqual(last);
        if (l > 0.01) expect(g).toBeGreaterThan(last);
        expect(Math.abs(r - g)).toBeLessThan(1e-9);
        expect(Math.abs(b - g)).toBeLessThan(1e-9);
        last = g;
      }
    }
  });

  // A normally exposed photo in scene-linear: Zone II, three stops under the
  // grey card, up to where a camera's clip lands, a stop over 1.
  it("prints a normally exposed scene from near the paper's white down to shadows above its black", () => {
    const encoded = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    const steps = 29;
    const scene = Array.from({ length: steps }, (_, i) => GREY * 2 ** (-3 + (i * 7) / (steps - 1)));
    for (const mode of [MODE.mono, MODE.plate]) {
      const print = scene.map((l) => encoded(printPixel(data, [l, l, l], { ...DEFAULTS, mode })[1]));
      expect(print[steps - 1]).toBeGreaterThan(0.95);
      expect(print[0]).toBeGreaterThan(0);
      for (let i = 1; i < steps; i++) expect(print[i] - print[i - 1]).toBeGreaterThan(1 / 255);
    }
  });

  it("warms a plate print with more red lamp and fewer blue", () => {
    const warm = printPixel(data, [GREY, GREY, GREY], { ...DEFAULTS, mode: MODE.plate, red: 0.5, blue: -0.5 });
    expect(warm[0]).toBeGreaterThan(warm[1]);
    expect(warm[2]).toBeLessThan(warm[1]);
  });

  it("renders something sensible whichever stage of the pair a preset carried", () => {
    const modes = [MODE.off, MODE.mono, MODE.plate];
    const scene: [number, number, number][] = [[0.18, 0.18, 0.18], [0.5, 0.1, 0.02], [1, 1, 1], [0, 0, 0]];
    for (const taking of modes) {
      for (const paper of modes) {
        for (const lin of scene) {
          const out = printPixel(data, lin, { ...DEFAULTS, mode: taking, red: 0.3 }, paper);
          for (const c of out) expect(Number.isFinite(c), `${taking}/${paper}`).toBe(true);
          if (paper !== MODE.off) for (const c of out) expect(c).toBeGreaterThanOrEqual(0), expect(c).toBeLessThanOrEqual(1);
        }
        const grey = printPixel(data, [GREY, GREY, GREY], { ...DEFAULTS, mode: taking }, paper);
        if (paper !== MODE.off) expect(grey[1]).toBeGreaterThan(0.1);
        if (paper === MODE.off && taking === MODE.mono) expect(grey[0]).toBeCloseTo(GREY, 1);
      }
    }
  });
});
