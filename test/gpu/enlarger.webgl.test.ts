// The two stages on the real renderer. Run via `npm run test:gpu` (run.cjs
// copies this file into a SafeLight checkout and runs it under its headless
// Chromium + SwiftShader rig). What the CPU suite cannot check: both stages
// compile and link with the host's namespacing; while the print is off the
// photo renders bit for bit as without the extension; the r16f table uploads
// and reads as the CPU twin reads its half-float copy; monochrome and plate
// prints match `printPixel` texel for texel. The open probe hands `lin` out as
// the display value, so a "scene" capture is what the scene-linear and
// tone-map stages leave.

import { describe, expect, it } from "vitest";
import { DEFAULTS, MODE, STAGE, TABLE_KEY, deriveAll, resetPatch, type Params } from "@en/params";
import { printPixel } from "@en/print";
import { allStages } from "@en/stages";
import { paperTableData } from "@en/table";
import type { Vec3 } from "@en/taking";
import { pairFor } from "@en/paper";
import { CURRENT_PROCESS_VERSION, LEGACY_PROCESS_VERSION } from "@/catalog/process-version";
import type { ResolvedPipeline } from "@/rendering/webgl/resolved-pipeline";
import {
  LINEAR_PROBE_PIPELINE,
  OPEN_PROBE,
  basicStagesFor,
  floatImage,
  identityParams,
  toHalf,
  withRenderer,
  type FloatImage,
} from "@/rendering/webgl/webgl.test-support";

const LINEAR = { encoding: "linear", primaries: "rec709" } as const;
const AS_DRAWN = { encoding: "perceptual", primaries: "rec709" } as const;

interface Shot {
  data: Float32Array;
  width: number;
  height: number;
}

const table = paperTableData();
const halfTable = (table.data as Float32Array).map(toHalf);

function render(
  image: FloatImage,
  bags: Record<string, Record<string, unknown>>,
  point: "scene" | "pre-output",
  stages = allStages(),
  pipeline: ResolvedPipeline = OPEN_PROBE,
  processVersion: number = CURRENT_PROCESS_VERSION,
): Record<string, Shot> {
  const out: Record<string, Shot> = {};
  withRenderer({ stages, pipeline }, (renderer) => {
    renderer.setImage(image);
    renderer.setParams(identityParams({ processVersion }));
    renderer.setStageTextures({ [`${STAGE.paper}.${TABLE_KEY}`]: table });
    for (const [name, bag] of Object.entries(bags)) {
      renderer.setContributedParams(bag);
      const frame = renderer.readFloatFrame(point, Infinity, point === "scene" ? LINEAR : AS_DRAWN);
      if (!frame) throw new Error(`no frame for ${name}`);
      out[name] = { data: frame.data, width: frame.width, height: frame.height };
    }
  });
  return out;
}

const PATCHES: Vec3[] = [
  [0, 0, 0],
  [0.0005, 0.0005, 0.0005],
  [0.004, 0.004, 0.004],
  [0.02, 0.02, 0.02],
  [0.09, 0.09, 0.09],
  [0.18, 0.18, 0.18],
  [0.4, 0.4, 0.4],
  [0.9, 0.9, 0.9],
  [1.6, 1.6, 1.6],
  [6, 6, 6],
  [0.6, 0.4, 0.3],
  [0.35, 0.2, 0.14],
  [0.5, 0.12, 0.1],
  [0.08, 0.12, 0.5],
  [0.1, 0.45, 0.12],
  [0.7, 0.6, 0.08],
  [0.3, 0.1, 0.4],
  [-0.02, 0.4, 0.1],
  [0.6, -0.05, 0.02],
  [-0.01, -0.01, -0.01],
];

/** One patch per 4 × 4 px tile across a 64 × 32 frame, a little brighter down the frame. */
function patchScene(w = 64, h = 32): { image: FloatImage; texel: (x: number, y: number) => Vec3 } {
  const texel = (x: number, y: number): Vec3 => {
    const i = (Math.floor(x / 4) + Math.floor(y / 4) * (w / 4)) % PATCHES.length;
    const k = 0.8 + 0.4 * (y / h);
    const c = PATCHES[i];
    return [toHalf(c[0] * k), toHalf(c[1] * k), toHalf(c[2] * k)];
  };
  return { image: floatImage(w, h, texel), texel };
}

const at = (over: Partial<Params>): Params => ({ ...DEFAULTS, ...over });
const graded = (contrast: number, time: number) => pairFor(contrast, time);

const CASES: [string, Params][] = [
  ["mono, base print", at({ mode: MODE.mono })],
  ["mono, red filter, hard and long", at({ mode: MODE.mono, monoFilter: 4, ...graded(20, 1.2) })],
  ["mono, blue filter, soft and short", at({ mode: MODE.mono, monoFilter: 6, ...graded(-40, -2.5) })],
  ["mono, yellow-green", at({ mode: MODE.mono, monoFilter: 2, ...graded(6, 0.4) })],
  ["plate, camera", at({ mode: MODE.plate })],
  ["plate, wratten with lamps", at({ mode: MODE.plate, plateFilters: 1, red: 0.6, blue: -0.4, ...graded(8, -0.3) })],
  ["plate, channels", at({ mode: MODE.plate, plateFilters: 2, red: -1.5, blue: 1.75, ...graded(-12, 0.9) })],
];

function expectBitExact(a: Shot, b: Shot): void {
  expect(a.width).toBe(b.width);
  let differing = 0;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) differing++;
  expect(differing).toBe(0);
}

describe("Enlarger stages on the real renderer", () => {
  it("leaves the photo bit for bit as without the extension while the print is off", () => {
    const { image } = patchScene();
    const bare = render(image, { bare: {} }, "pre-output", []).bare;
    const idle = render(
      image,
      {
        empty: {},
        reset: resetPatch(),
        settings: deriveAll(at({ monoFilter: 4, plateFilters: 1, red: 1, blue: -1, ...graded(12, 1) })),
      },
      "pre-output",
    );
    for (const shot of Object.values(idle)) expectBitExact(shot, bare);
  });

  it("prints every texel as the CPU model does", () => {
    const { image, texel } = patchScene();
    const shots = render(image, Object.fromEntries(CASES.map(([n, p]) => [n, deriveAll(p)])), "scene");
    for (const [name, p] of CASES) {
      const shot = shots[name];
      let worst = 0;
      let changed = 0;
      for (let y = 0; y < shot.height; y++) {
        for (let x = 0; x < shot.width; x++) {
          const want = printPixel(halfTable, texel(x, y), p);
          const o = (y * shot.width + x) * 4;
          for (let c = 0; c < 3; c++) {
            worst = Math.max(worst, Math.abs(shot.data[o + c] - want[c]));
            changed = Math.max(changed, Math.abs(want[c] - texel(x, y)[c]));
          }
        }
      }
      console.log(`[enlarger-gpu] ${name}: worst ${worst.toExponential(2)}`);
      expect(changed, name).toBeGreaterThan(0.05);
      expect(worst, name).toBeLessThan(1e-4);
    }
  });

  it("prints a monochrome photo in grey", () => {
    const { image } = patchScene();
    const shot = render(image, { mono: deriveAll(at({ mode: MODE.mono, monoFilter: 3 })) }, "scene").mono;
    for (let i = 0; i < shot.data.length; i += 4) {
      expect(shot.data[i]).toBe(shot.data[i + 1]);
      expect(shot.data[i + 2]).toBe(shot.data[i + 1]);
    }
  });

  // The core shoulder squeezes everything above 0.85 under 1 before the
  // tone map. The paper prints the scene as it was before that squeeze, as
  // the source prints a negative whose highlights run on past its clip.
  it("prints the scene the core shoulder compressed, its highlights up to the paper's white", () => {
    const stops = 32;
    const value = (x: number) => toHalf(0.0225 * 2 ** ((x * 7) / (stops - 1)));
    const image = floatImage(stops, 2, (x) => [value(x), value(x), value(x)]);
    const mono = at({ mode: MODE.mono });
    const stages = [...basicStagesFor(CURRENT_PROCESS_VERSION), ...allStages()];
    const shot = render(image, { mono: deriveAll(mono) }, "scene", stages, LINEAR_PROBE_PIPELINE).mono;
    let worst = 0;
    let last = 0;
    for (let x = 0; x < stops; x++) {
      const v = value(x);
      const got = shot.data[(shot.width + x) * 4 + 1];
      worst = Math.max(worst, Math.abs(got - printPixel(halfTable, [v, v, v], mono)[1]));
      expect(got).toBeGreaterThan(last);
      last = got;
    }
    console.log(`[enlarger-gpu] under the shoulder: worst ${worst.toExponential(2)}, white ${last.toFixed(4)}`);
    expect(worst).toBeLessThan(2e-4);
    expect(last).toBeGreaterThan(0.95);
  });

  it("prints a version 1 photo, with Basic's tone block and without it", () => {
    const { image } = patchScene();
    const mono = deriveAll(at({ mode: MODE.mono }));
    for (const stages of [[...basicStagesFor(LEGACY_PROCESS_VERSION), ...allStages()], allStages()]) {
      const shot = render(image, { mono }, "scene", stages, LINEAR_PROBE_PIPELINE, LEGACY_PROCESS_VERSION).mono;
      let grey = 0;
      for (let i = 0; i < shot.data.length; i += 4) grey = Math.max(grey, shot.data[i + 1]);
      expect(grey).toBeGreaterThan(0.5);
      expect(grey).toBeLessThanOrEqual(1);
    }
  });
});
