// The paper for the GPU: each pass tabulated over the exposure it sees, in
// stops (time + log2 of the light, t − γn·log2 L), and read with linear
// interpolation, as paper.rs `PaperTable` does for its screen. A texel holds
// the share of silver a pass leaves unexposed, 1 − fraction, as its negative
// log2: the two add to the print's, and a half float keeps both ends of the
// scale, near no silver and near all of it, to a part in a few thousand of
// the print. The table doesn't depend on the times, so it is one texture for
// every photo; the times move where a pixel reads it. `printFromTable` is the
// paper stage's GLSL (glsl.ts) in TypeScript.

import { LOG10_2, NEGATIVE_GAMMA, paper, reflect, unexposed } from "./paper";
import type { StageTextureData } from "./safelight";

/** Stops of exposure the table covers: outside them both passes are within a
 *  millionth of no silver and of all of it. Row 0 is the soft pass, row 1 the
 *  hard one. */
export const TABLE = { width: 2048, height: 2, from: -4, to: 12 } as const;

/** The most a texel holds: a share of 2^−30 is no light left to print. */
export const MOST_LEFT_LOG = 30;

/** Entries per stop. */
export const PER_STOP = (TABLE.width - 1) / (TABLE.to - TABLE.from);

export function paperTableData(): StageTextureData {
  const p = paper();
  const data = new Float32Array(TABLE.width * TABLE.height);
  for (let i = 0; i < TABLE.width; i++) {
    const logE = LOG10_2 * (TABLE.from + i / PER_STOP);
    data[i] = Math.min(MOST_LEFT_LOG, -Math.log2(unexposed(p.soft, logE)));
    data[TABLE.width + i] = Math.min(MOST_LEFT_LOG, -Math.log2(unexposed(p.hard, logE)));
  }
  return { data, width: TABLE.width, height: TABLE.height, format: "r16f", version: 1 };
}

function readPass(data: Float32Array, row: number, stops: number): number {
  const x = Math.min(TABLE.width - 1, Math.max(0, (stops - TABLE.from) * PER_STOP));
  const i = Math.min(Math.floor(x), TABLE.width - 2);
  const t = x - i;
  const at = row * TABLE.width + i;
  return data[at] * (1 - t) + data[at + 1] * t;
}

/** The linear print value of scene value `l` for a pair of times in stops
 *  from the base exposure, read from `data`. */
export function printFromTable(data: Float32Array, l: number, soft: number, hard: number): number {
  if (l <= 0) return reflect(1);
  const v = Number.isNaN(l) ? 1 : l;
  const p = paper();
  const scene = -NEGATIVE_GAMMA * Math.log2(v);
  const left = readPass(data, 0, p.baseSoft + soft + scene) + readPass(data, 1, p.baseHard + hard + scene);
  return reflect(1 - 2 ** -left);
}
