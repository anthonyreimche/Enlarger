// The two stages' GLSL, generated from taking.ts, paper.ts and table.ts. Each
// function mirrors its TypeScript twin (`take`, `printFromTable`). Uniform keys
// (mode, monoFilter, plateFilters, red, blue, soft, hard) and the table's key
// are written bare: the host rewrites them, by whole word, to the stage's
// namespaced names, so no local or parameter shares one. Tables are written as
// literals inside functions, never as const arrays, which Direct3D 11 would
// copy into every pixel's scratch memory.

import { DMAX, NEGATIVE_GAMMA, paper } from "./paper";
import { TABLE_KEY } from "./params";
import { PER_STOP, TABLE } from "./table";
import { MONO_FILTERS, PLATE_FILTERS, monoWeights, plateRows, settleWeights, type Vec3 } from "./taking";

export function glslFloat(v: number): string {
  const s = String(v);
  return /[.e]/.test(s) ? s : `${s}.0`;
}

const vec3 = (v: Vec3): string => `vec3(${v.map(glslFloat).join(", ")})`;

function monoFn(): string {
  const cases = MONO_FILTERS.slice(1).map((_, i) => `  if (id == ${i + 1}) return ${vec3(monoWeights(i + 1))};`);
  return `vec3 enMono(int id) {
${cases.join("\n")}
  return ${vec3(monoWeights(0))};
}`;
}

function plateFn(): string {
  const take = (i: number) => {
    const [r, g, b] = plateRows(i);
    return `vec3(dot(${vec3(r)}, x), dot(${vec3(g)}, x), dot(${vec3(b)}, x))`;
  };
  const cases = PLATE_FILTERS.slice(1).map((_, i) => `  if (id == ${i + 1}) return ${take(i + 1)};`);
  return `vec3 enPlate(int id, vec3 x) {
${cases.join("\n")}
  return ${take(0)};
}`;
}

const SETTLE = `vec3 enSettle(vec3 p, float lum) {
  if (!(lum > 0.0)) return any(lessThan(p, vec3(0.0))) ? vec3(min(lum, 0.0)) : p;
  float t = 1.0;
  for (int i = 0; i < 3; i++) {
    if (p[i] < 0.0) t = min(t, lum / (lum - p[i]));
  }
  return t < 1.0 ? vec3(lum) + t * (p - vec3(lum)) : p;
}`;

export const TAKING_HELPERS = [monoFn(), plateFn(), SETTLE].join("\n\n");

export const TAKING_GLSL = `if (mode == 1) {
  lin = vec3(dot(enMono(monoFilter), lin));
} else if (mode == 2) {
  vec3 enTaken = enSettle(enPlate(plateFilters, lin), dot(${vec3(settleWeights())}, lin));
  lin = enTaken * vec3(exp2(red), 1.0, exp2(blue));
}`;

const W = TABLE.width;

/** The share of silver pass `row` leaves unexposed at `stops` of exposure, as its negative log2. */
const LEFT = `float enLeft(int row, float stops) {
  float x = clamp((stops - ${glslFloat(TABLE.from)}) * ${glslFloat(PER_STOP)}, 0.0, ${glslFloat(W - 1)});
  highp int i = int(min(floor(x), ${glslFloat(W - 2)}));
  float t = x - float(i);
  float a = texelFetch(${TABLE_KEY}, ivec2(i, row), 0).r;
  float b = texelFetch(${TABLE_KEY}, ivec2(i + 1, row), 0).r;
  return mix(a, b, t);
}`;

const black = (): number => paper().black;

/** Linear print value of scene value `l` under absolute times `ts`, `th`. */
const PRINT = `float enPrint(float l, float ts, float th) {
  if (l <= 0.0) return 0.0;
  float v = isnan(l) ? 1.0 : l;
  float scene = ${glslFloat(-NEGATIVE_GAMMA)} * log2(v);
  float left = exp2(-(enLeft(0, ts + scene) + enLeft(1, th + scene)));
  float r = exp2(${glslFloat(-DMAX * Math.log2(10))} * (1.0 - left));
  return clamp((r - ${glslFloat(black())}) / ${glslFloat(1 - black())}, 0.0, 1.0);
}`;

export const PAPER_HELPERS = [LEFT, PRINT].join("\n\n");

/** The print is of the scene before the core shoulder, which would hold every
 *  highlight under the clip's textured white; photos before version 2 keep it. */
export const PAPER_GLSL = `if (mode > 0 && textureSize(${TABLE_KEY}, 0).x == ${W}) {
#if SL_PROCESS_VERSION >= 2
  lin *= slShoulderGain;
#endif
  float enTs = ${glslFloat(paper().baseSoft)} + soft;
  float enTh = ${glslFloat(paper().baseHard)} + hard;
  if (mode == 1) {
    lin = vec3(enPrint(lin.g, enTs, enTh));
  } else {
    lin = vec3(enPrint(lin.r, enTs, enTh), enPrint(lin.g, enTs, enTh), enPrint(lin.b, enTs, enTh));
  }
}`;
