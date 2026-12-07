// The print's params and the bridge to the develop param bag. The bag holds
// what the source's print holds: the mode, the taking filters, the two lamps
// and the two exposures of the split-grade pair (stops from the paper's base
// exposure). Grade and exposure time are read from the pair (paper.ts). The
// mode is a uniform of both stages and each stage acts on its own copy alone,
// so a bag carrying one stage's keys renders the same on every path; the panel
// reads the paper's copy, else the taking stage's.

import { MONO_FILTERS, PLATE_FILTERS } from "./taking";

export const EXT_ID = "enlarger";
export const PANEL_ID = `${EXT_ID}.panel`;
export const STAGE = { taking: `${EXT_ID}.taking`, paper: `${EXT_ID}.paper` } as const;
export type StageName = keyof typeof STAGE;
/** The paper stage's table texture (table.ts). */
export const TABLE_KEY = "paperTable";

export const MODE = { off: 0, mono: 1, plate: 2 } as const;
/** Lamps stay within this many stops of the placing (print.rs LAMP_LIMIT). */
export const LAMP_LIMIT = 2;
/** The furthest either exposure may stand from the base: the time's limit and
 *  the widest grade's half, with room to spare. */
export const PAIR_LIMIT = 8;

export interface Params {
  mode: number;
  monoFilter: number;
  plateFilters: number;
  red: number;
  blue: number;
  soft: number;
  hard: number;
}

export type Param = keyof Params;

export interface FieldSpec {
  param: Param;
  stage: StageName;
  key: string;
  type: "int" | "float";
  def: number;
  min: number;
  max: number;
  label: string;
  /** What a whole stored value is called in the panel (the uniform's `display.options`). */
  names?: readonly string[];
}

export const MODE_NAMES = ["Off", "Monochrome", "Plate"] as const;

export const FIELDS: readonly FieldSpec[] = [
  { param: "mode", stage: "paper", key: "mode", type: "int", def: MODE.off, min: 0, max: 2, label: "Print", names: MODE_NAMES },
  { param: "monoFilter", stage: "taking", key: "monoFilter", type: "int", def: 0, min: 0, max: MONO_FILTERS.length - 1, label: "Filter", names: MONO_FILTERS.map((f) => f.label) },
  { param: "plateFilters", stage: "taking", key: "plateFilters", type: "int", def: 0, min: 0, max: PLATE_FILTERS.length - 1, label: "Taking filters", names: PLATE_FILTERS.map((f) => f.label) },
  { param: "red", stage: "taking", key: "red", type: "float", def: 0, min: -LAMP_LIMIT, max: LAMP_LIMIT, label: "Red lamp" },
  { param: "blue", stage: "taking", key: "blue", type: "float", def: 0, min: -LAMP_LIMIT, max: LAMP_LIMIT, label: "Blue lamp" },
  { param: "soft", stage: "paper", key: "soft", type: "float", def: 0, min: -PAIR_LIMIT, max: PAIR_LIMIT, label: "Soft exposure" },
  { param: "hard", stage: "paper", key: "hard", type: "float", def: 0, min: -PAIR_LIMIT, max: PAIR_LIMIT, label: "Hard exposure" },
];

export const DEFAULTS: Readonly<Params> = { mode: MODE.off, monoFilter: 0, plateFilters: 0, red: 0, blue: 0, soft: 0, hard: 0 };

const qualified = (f: FieldSpec): string => `${STAGE[f.stage]}.${f.key}`;

/** The mode's key in each stage, taking first. */
export function modeKeys(): [string, string] {
  return [`${STAGE.taking}.mode`, `${STAGE.paper}.mode`];
}

export type Bag = Readonly<Record<string, unknown>>;
export type Patch = Record<string, number>;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function held(f: FieldSpec, v: number): number {
  const x = f.type === "int" ? Math.round(v) : v;
  return Math.min(f.max, Math.max(f.min, x));
}

/** The params a bag holds; the default for anything missing or foreign. */
export function readParams(bag: Bag): Params {
  const out: Params = { ...DEFAULTS };
  for (const f of FIELDS) {
    const v = f.param === "mode" ? [bag[modeKeys()[1]], bag[modeKeys()[0]]].find(finite) : bag[qualified(f)];
    if (finite(v)) out[f.param] = held(f, v);
  }
  return out;
}

/** Every key to store for a parameter set. */
export function deriveAll(p: Params): Patch {
  const patch: Patch = {};
  for (const f of FIELDS) {
    if (f.param === "mode") for (const k of modeKeys()) patch[k] = p.mode;
    else patch[qualified(f)] = p[f.param];
  }
  return patch;
}

export function resetPatch(): Patch {
  return deriveAll(DEFAULTS);
}
