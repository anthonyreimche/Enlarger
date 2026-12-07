// The taking side: the camera channels a typical camera records, the
// monochrome mix behind a contrast filter, the three plates and their settle
// (Mimizan's mix.rs and plate.rs, tests ported where the source has them).

import { describe, expect, it } from "vitest";
import {
  CAMERA_RGB,
  MONO_FILTERS,
  NATIVE,
  PLATE_FILTERS,
  filtered,
  invert,
  monoWeights,
  plateRows,
  plateRowsOnCamera,
  settle,
  settleWeights,
  take,
} from "../src/taking";

type Vec3 = [number, number, number];
type Mat3 = [Vec3, Vec3, Vec3];
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe("the typical camera", () => {
  it("sees the working space's white as white in every channel", () => {
    for (const row of CAMERA_RGB) expect(sum(row)).toBeCloseTo(1, 12);
  });

  it("is undone by the Camera plate set, which sharpens colour (plate.rs camera_matrix_inverts_the_camera)", () => {
    const rows = plateRowsOnCamera(0);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (i === j) expect(rows[i][j]).toBeGreaterThan(1);
        else expect(rows[i][j]).toBeLessThan(0);
      }
    }
    const onWorking = plateRows(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(onWorking[i][j]).toBeCloseTo(i === j ? 1 : 0, 12);
  });

  it("inverts a matrix", () => {
    const m: Mat3 = [[2, 1, 0], [0, 1, 0], [1, 0, 3]];
    const inv = invert(m);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const v = m[i][0] * inv[0][j] + m[i][1] * inv[1][j] + m[i][2] * inv[2][j];
        expect(v).toBeCloseTo(i === j ? 1 : 0, 12);
      }
    }
  });
});

describe("filters (mix.rs)", () => {
  it("lists the source's contrast filters with its transmissions", () => {
    expect(MONO_FILTERS.map((f) => [f.label, f.transmission])).toEqual([
      ["None", [1, 1, 1]],
      ["Yellow (#8)", [1, 0.9, 0.1]],
      ["Yellow-green (#11)", [0.55, 1, 0.25]],
      ["Orange (#16)", [1, 0.5, 0.02]],
      ["Red (#25)", [1, 0.08, 0]],
      ["Green (#58)", [0.1, 1, 0.1]],
      ["Blue (#47)", [0.03, 0.25, 1]],
    ]);
  });

  it("filters weights as w·T, normalized", () => {
    const red = filtered(NATIVE, [1, 0.08, 0]);
    expect(red[0]).toBeCloseTo(0.25 / 0.29, 12);
    expect(red[1]).toBeCloseTo(0.04 / 0.29, 12);
    expect(red[2]).toBe(0);
  });
});

describe("monochrome", () => {
  it("keeps grey grey behind every filter", () => {
    MONO_FILTERS.forEach((_, i) => expect(sum(monoWeights(i)), MONO_FILTERS[i].label).toBeCloseTo(1, 12));
  });

  it("with no filter is the camera's native mix of its channels", () => {
    const w = monoWeights(0);
    const lin: Vec3 = [0.6, 0.3, 0.1];
    const cam = CAMERA_RGB.map((row) => dot(row, lin));
    expect(dot(w, lin)).toBeCloseTo(dot(NATIVE, cam), 12);
  });

  it("darkens blue and lightens red behind red glass", () => {
    const sky: Vec3 = [0.1, 0.2, 0.6];
    const brick: Vec3 = [0.5, 0.15, 0.08];
    expect(dot(monoWeights(4), sky)).toBeLessThan(dot(monoWeights(0), sky));
    expect(dot(monoWeights(4), brick)).toBeGreaterThan(dot(monoWeights(0), brick));
  });

  it("gives three equal channels", () => {
    const out = take([0.4, 0.2, 0.1], { mode: 1, monoFilter: 3, plateFilters: 0, red: 1, blue: -1 });
    expect(out[0]).toBe(out[1]);
    expect(out[1]).toBe(out[2]);
  });
});

describe("plates (plate.rs)", () => {
  it("names the three taking sets", () => {
    expect(PLATE_FILTERS.map((f) => f.label)).toEqual(["Camera", "Wratten", "Channels"]);
  });

  it("puts red 25, green 58 and blue 47 in front of the native mix", () => {
    const rows = plateRowsOnCamera(1);
    const want = [
      [0.862, 0.138, 0],
      [0.045, 0.909, 0.045],
      [0.02, 0.327, 0.654],
    ];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(rows[i][j]).toBeCloseTo(want[i][j], 3);
  });

  it("keeps grey grey with every set (every_set_keeps_grey_grey)", () => {
    PLATE_FILTERS.forEach((_, i) => {
      for (const row of plateRows(i)) expect(sum(row)).toBeCloseTo(1, 12);
      const out = take([0.4, 0.4, 0.4], { mode: 2, monoFilter: 0, plateFilters: i, red: 0, blue: 0 });
      for (const v of out) expect(v).toBeCloseTo(0.4, 12);
    });
    expect(sum(settleWeights())).toBeCloseTo(1, 12);
  });

  it("takes the channels as the camera recorded them, calmer than the photo's colours", () => {
    const red: Vec3 = [0.5, 0.1, 0.05];
    const out = take(red, { mode: 2, monoFilter: 0, plateFilters: 2, red: 0, blue: 0 });
    expect(out[0] - out[1]).toBeLessThan(red[0] - red[1]);
  });

  it("lifts a plate below no light and keeps the luminance (a_negative_plate_is_lifted…)", () => {
    const lum = 0.25 * 0.2 + 0.5 * 0.8 + 0.25 * 0.1;
    const p: Vec3 = [1.8 * 0.2 - 0.5 * 0.8 - 0.3 * 0.1, 0.8, -0.8 * 0.2 + 0.5 * 0.8 + 1.3 * 0.1];
    expect(p[0]).toBeLessThan(0);
    const s = settle(p, lum);
    expect(Math.abs(s[0])).toBeLessThan(1e-12);
    expect(s[1]).toBeGreaterThan(0);
    expect(s[1]).toBeLessThan(0.8);
    expect(s[2]).toBeGreaterThan(p[2]);
    const t = (lum - 0) / (lum - p[0]);
    expect(s[1]).toBeCloseTo(lum + t * (p[1] - lum), 12);
    expect(settle([0.4, 1.3, 0.2], 0.5)).toEqual([0.4, 1.3, 0.2]);
    expect(settle([-0.1, 0.2, 0.1], 0)).toEqual([0, 0, 0]);
    expect(settle([-0.1, 0.2, 0.1], -0.05)).toEqual([-0.05, -0.05, -0.05]);
  });

  it("lights the red and blue plates by their lamps, in stops", () => {
    const base = take([0.3, 0.3, 0.3], { mode: 2, monoFilter: 0, plateFilters: 0, red: 0, blue: 0 });
    const lit = take([0.3, 0.3, 0.3], { mode: 2, monoFilter: 0, plateFilters: 0, red: 1, blue: -0.5 });
    expect(lit[0]).toBeCloseTo(base[0] * 2, 12);
    expect(lit[1]).toBeCloseTo(base[1], 12);
    expect(lit[2]).toBeCloseTo(base[2] * 2 ** -0.5, 12);
  });

  it("leaves the colour alone while the print is off", () => {
    expect(take([0.6, -0.1, 2], { mode: 0, monoFilter: 4, plateFilters: 1, red: 1, blue: 1 })).toEqual([0.6, -0.1, 2]);
  });
});
