// A pixel's whole print, as the taking stage and then the paper stage make it:
// the CPU twin the GPU suite holds the two stages to.

import { MODE, type Params } from "./params";
import { printFromTable } from "./table";
import { take, type Vec3 } from "./taking";

/** `paperMode` is the paper stage's own mode when a bag carries only one stage's keys. */
export function printPixel(table: Float32Array, lin: Vec3, p: Params, paperMode: number = p.mode): Vec3 {
  const taken = take(lin, p);
  if (paperMode === MODE.off) return taken;
  if (paperMode === MODE.mono) {
    const v = printFromTable(table, taken[1], p.soft, p.hard);
    return [v, v, v];
  }
  return taken.map((l) => printFromTable(table, l, p.soft, p.hard)) as Vec3;
}
