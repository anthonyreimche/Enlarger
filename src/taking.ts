// The taking side: what reaches the paper from each pixel. Ported from
// Mimizan (Dragan Bojovic, GPL-3.0-or-later), crates/mimizan-core/src/mix.rs
// (weights, filters) and plate.rs (plates, settle, the camera matrix).
//
// Mimizan works on a RAW's white-balanced camera channels; Safelight hands
// its stages colorimetric linear Rec.709. So the camera channels are
// rebuilt through one fixed, typical camera matrix (CAMERA_XYZ), and every
// weight set of the source is applied to those. The Camera plate set is that
// matrix undone, which leaves the photo's own colours.

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

/** A typical camera's XYZ → camera matrix under D65, rows R, G, B: the one
 *  Mimizan's own plate tests use (plate.rs, `every_set_keeps_grey_grey`). */
const CAMERA_XYZ: Mat3 = [
  [1.1607, -0.4491, -0.0977],
  [-0.4522, 1.246, 0.2304],
  [-0.0458, 0.1519, 0.7616],
];

/** Linear sRGB (Rec.709, D65) → XYZ (plate.rs `PlateSpace::Srgb::rgb_to_xyz`). */
const REC709_TO_XYZ: Mat3 = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];

/** The camera's default mix of its channels (mix.rs `Weights::default`). */
export const NATIVE: Vec3 = [0.25, 0.5, 0.25];

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const cell = (i: number, j: number) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
  return [0, 1, 2].map((i) => [cell(i, 0), cell(i, 1), cell(i, 2)]) as Mat3;
}

/** plate.rs `mat_inv`. */
export function invert(m: Mat3): Mat3 {
  const det =
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const c = (a: number, b: number, cc: number, d: number) => (a * d - b * cc) / det;
  return [
    [c(m[1][1], m[1][2], m[2][1], m[2][2]), c(m[0][2], m[0][1], m[2][2], m[2][1]), c(m[0][1], m[0][2], m[1][1], m[1][2])],
    [c(m[1][2], m[1][0], m[2][2], m[2][0]), c(m[0][0], m[0][2], m[2][0], m[2][2]), c(m[0][2], m[0][0], m[1][2], m[1][0])],
    [c(m[1][0], m[1][1], m[2][0], m[2][1]), c(m[0][1], m[0][0], m[2][1], m[2][0]), c(m[0][0], m[0][1], m[1][0], m[1][1])],
  ];
}

const normalized = (v: Vec3): Vec3 => {
  const s = v[0] + v[1] + v[2];
  return [v[0] / s, v[1] / s, v[2] / s];
};

/** The camera's white-balanced channels from linear Rec.709: rows sum to one
 *  so the working white reads as white in each (plate.rs `camera`). */
export const CAMERA_RGB: Mat3 = multiply(CAMERA_XYZ, REC709_TO_XYZ).map(normalized) as Mat3;

/** Weights behind a filter of transmission `t`: w·T, normalized (mix.rs `Weights::filtered`). */
export function filtered(w: Vec3, t: Vec3): Vec3 {
  return normalized([w[0] * t[0], w[1] * t[1], w[2] * t[2]]);
}

export interface FilterDef {
  label: string;
  /** Transmission of the camera's R, G and B channels. */
  transmission: Vec3;
}

/** The contrast filters, as the source's approximate transmissions (mix.rs `ColorFilter`). */
export const MONO_FILTERS: readonly FilterDef[] = [
  { label: "None", transmission: [1, 1, 1] },
  { label: "Yellow (#8)", transmission: [1, 0.9, 0.1] },
  { label: "Yellow-green (#11)", transmission: [0.55, 1, 0.25] },
  { label: "Orange (#16)", transmission: [1, 0.5, 0.02] },
  { label: "Red (#25)", transmission: [1, 0.08, 0] },
  { label: "Green (#58)", transmission: [0.1, 1, 0.1] },
  { label: "Blue (#47)", transmission: [0.03, 0.25, 1] },
];

const RED_25 = MONO_FILTERS[4].transmission;
const GREEN_58 = MONO_FILTERS[5].transmission;
const BLUE_47 = MONO_FILTERS[6].transmission;

/** The plate sets, in plate.rs `PlateFilters` order. */
export const PLATE_FILTERS: readonly { label: string }[] = [{ label: "Camera" }, { label: "Wratten" }, { label: "Channels" }];

const rowTimes = (w: Vec3, m: Mat3): Vec3 => [
  w[0] * m[0][0] + w[1] * m[1][0] + w[2] * m[2][0],
  w[0] * m[0][1] + w[1] * m[1][1] + w[2] * m[2][1],
  w[0] * m[0][2] + w[1] * m[1][2] + w[2] * m[2][2],
];

/** The monochrome mix behind filter `i`, as weights on linear Rec.709. */
export function monoWeights(i: number): Vec3 {
  return rowTimes(filtered(NATIVE, (MONO_FILTERS[i] ?? MONO_FILTERS[0]).transmission), CAMERA_RGB);
}

/** A plate set's rows on the camera channels (plate.rs `PlateWeights`). */
export function plateRowsOnCamera(i: number): Mat3 {
  if (i === 1) return [filtered(NATIVE, RED_25), filtered(NATIVE, GREEN_58), filtered(NATIVE, BLUE_47)];
  if (i === 2) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return invert(CAMERA_RGB);
}

/** A plate set's rows on linear Rec.709. */
export function plateRows(i: number): Mat3 {
  return multiply(plateRowsOnCamera(i), CAMERA_RGB);
}

/** The luminance the settle keeps: the native mix, on linear Rec.709. */
export function settleWeights(): Vec3 {
  return rowTimes(NATIVE, CAMERA_RGB);
}

/** A plate below no light is brought back to none and the other two give up
 *  the same share of their distance to `lum` (plate.rs `settle_pixel`). */
export function settle(p: Vec3, lum: number): Vec3 {
  if (!(lum > 0)) return p.some((v) => v < 0) ? [Math.min(lum, 0), Math.min(lum, 0), Math.min(lum, 0)] : p;
  let t = 1;
  for (const v of p) if (v < 0) t = Math.min(t, lum / (lum - v));
  if (t >= 1) return p;
  return p.map((v) => lum + t * (v - lum)) as Vec3;
}

export interface TakingParams {
  /** 0 off, 1 monochrome, 2 plate. */
  mode: number;
  monoFilter: number;
  plateFilters: number;
  /** Lamp offsets of the red and blue plates, in stops. */
  red: number;
  blue: number;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** What the taking stage hands the paper, as its GLSL computes it. */
export function take(lin: Vec3, p: TakingParams): Vec3 {
  if (p.mode === 1) {
    const y = dot(monoWeights(p.monoFilter), lin);
    return [y, y, y];
  }
  if (p.mode !== 2) return lin;
  const rows = plateRows(p.plateFilters);
  const s = settle([dot(rows[0], lin), dot(rows[1], lin), dot(rows[2], lin)], dot(settleWeights(), lin));
  return [s[0] * 2 ** p.red, s[1], s[2] * 2 ** p.blue];
}
