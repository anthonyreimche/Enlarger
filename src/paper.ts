// The paper: a variable-contrast printing paper exposed in two passes, the
// split-grade print. Ported from Mimizan (Dragan Bojovic, GPL-3.0-or-later),
// crates/mimizan-core/src/paper.rs; every constant below is that file's.
//
// A scene value L (grey card 0.18, clip 1) gives the paper the exposure
// log10 E = log10 2 · (t − γn · log2 L), t the time in stops. The soft pass
// (filter 00) is the measured grade-00 stroke of the paper's datasheet as a
// logistic of a cubic, with a toe below it; the hard pass (filter 5) is a
// normal CDF in log exposure. The two share the silver,
// D/Dmax = 1 − (1 − a)(1 − b), and the print is the reflectance 10^−D with the
// paper's black taken to 0. Both times 0 is the base exposure: the pair that
// prints the grey card at GREY_DENSITY and the clip at CLIP_DENSITY.

export const DMAX = 2.0;
export const ISO_R_SOFT = 160;
export const ISO_R_HARD = 50;
export const NEGATIVE_GAMMA = 0.6;
export const SPEED_DENSITY = 0.6;
export const GREY_DENSITY = 0.67;
export const CLIP_DENSITY = 0.1;
const R_LOW = 0.04 / DMAX;
const R_HIGH = 0.9;
/** The exposure time stays within this many stops of its grade's speed-matched time. */
export const STOP_LIMIT = 3;
/** zone.rs GRAY_CARD and GAMMA. */
export const GREY = 0.18;
export const GAMMA = 2.2;

export const LOG10_2 = Math.LOG10E * Math.LN2;
const SQRT_PI = Math.sqrt(Math.PI);

/** The complementary error function to about 1e-14: the series of erf with
 *  positive terms below 2, the continued fraction of erfc from 2 on. */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2) {
    const x2 = x * x;
    let term = x;
    let sum = x;
    for (let n = 0; n < 200 && term > 1e-17 * sum; n++) {
      term *= (2 * x2) / (2 * n + 3);
      sum += term;
    }
    return 1 - ((2 / SQRT_PI) * Math.exp(-x2) * sum);
  }
  let f = x;
  for (let n = 80; n >= 1; n--) f = x + n / 2 / f;
  return Math.exp(-x * x) / (SQRT_PI * f);
}

/** Standard normal CDF (paper.rs `phi`). */
export function phi(x: number): number {
  return 0.5 * erfc(-x / Math.SQRT2);
}

/** Its inverse by bisection (paper.rs `probit`). */
function probit(p: number): number {
  let lo = -12;
  let hi = 12;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (phi(mid) < p) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// The logit of the measured grade-00 stroke, z(h) = a + bh + ch² + dh³, h in
// half-stops of relative log exposure (paper.rs SOFT_A … SOFT_H2).
const SOFT_A = -0.05416490427546971;
const SOFT_B = 1.1447781589403825;
const SOFT_C = 0.04294224462390111;
const SOFT_D = 0.1770836763782222;
const SOFT_H1 = -0.8533834586466166;
const SOFT_H2 = 2.048872180451122;

const softZ = (h: number): number => SOFT_A + SOFT_B * h + SOFT_C * h * h + SOFT_D * h * h * h;
const softDz = (h: number): number => SOFT_B + 2 * SOFT_C * h + 3 * SOFT_D * h * h;
const logistic = (z: number): number => 1 / (1 + Math.exp(-Math.min(40, Math.max(-40, z))));

/** h of the speed point and the toe's quadratic coefficient (paper.rs `soft_anchors`). */
function softAnchors(): { hSpeed: number; toe: number } {
  const hAt = (target: number): number => {
    let lo = SOFT_H1;
    let hi = SOFT_H2;
    for (let i = 0; i < 80; i++) {
      const mid = 0.5 * (lo + hi);
      if (logistic(softZ(mid)) < target) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };
  const hSpeed = hAt(SPEED_DENSITY / DMAX);
  const hLow = hAt(R_HIGH) - 2 * (ISO_R_SOFT / 100);
  const u = hLow - SOFT_H1;
  const zLow = Math.log(R_LOW / (1 - R_LOW));
  const toe = (zLow - softZ(SOFT_H1) - softDz(SOFT_H1) * u) / (u * u);
  return { hSpeed, toe };
}

/** Where the toe's quadratic would turn back up (paper.rs `toe_floor`). */
function toeFloor(toe: number): number {
  return toe > 0 ? -softDz(SOFT_H1) / (2 * toe) : Number.NEGATIVE_INFINITY;
}

export type Component =
  | { kind: "normal"; mu: number; sigma: number }
  | { kind: "soft"; mu: number; hSpeed: number; toe: number };

/** The logit of the soft pass at chart coordinate `h`, toe and straight end included. */
function softLogit(c: { toe: number }, h: number): number {
  if (h < SOFT_H1) {
    const u = Math.max(h - SOFT_H1, toeFloor(c.toe));
    return softZ(SOFT_H1) + softDz(SOFT_H1) * u + c.toe * u * u;
  }
  if (h > SOFT_H2) return softZ(SOFT_H2) + softDz(SOFT_H2) * (h - SOFT_H2);
  return softZ(h);
}

/** Silver fraction of one pass at log10 exposure `logE` (paper.rs `Component::fraction`). */
export function fraction(c: Component, logE: number): number {
  if (c.kind === "normal") return phi((logE - c.mu) / c.sigma);
  return logistic(softLogit(c, c.hSpeed + 2 * (logE - c.mu)));
}

/** The share of silver a pass leaves unexposed, 1 − fraction, worked out
 *  without the cancellation near all of it. */
export function unexposed(c: Component, logE: number): number {
  if (c.kind === "normal") return phi(-(logE - c.mu) / c.sigma);
  return logistic(-softLogit(c, c.hSpeed + 2 * (logE - c.mu)));
}

/** log10 paper exposure of scene value `l` at `t` stops of time. */
export const logExposure = (l: number, t: number): number => LOG10_2 * (t - NEGATIVE_GAMMA * Math.log2(l));

export interface Paper {
  soft: Component;
  hard: Component;
  /** Each pass's base exposure in stops over its speed-matched time. */
  baseSoft: number;
  baseHard: number;
  /** 10^−Dmax, the reflectance of the paper's black. */
  black: number;
}

/** D/Dmax of scene value `l` under absolute times. `l ≤ 0` is a clear
 *  negative, the paper's black; what is no number prints as the clip. */
function fractionAt(p: Paper, l: number, soft: number, hard: number): number {
  if (l <= 0) return 1;
  const v = Number.isNaN(l) ? 1 : l;
  const a = fraction(p.soft, logExposure(v, soft));
  const b = fraction(p.hard, logExposure(v, hard));
  return 1 - (1 - a) * (1 - b);
}

/** The paper's constants, solved once (paper.rs `Paper::solve`). */
function solve(): Paper {
  const span = probit(R_HIGH) - probit(R_LOW);
  const sigma = ISO_R_HARD / 100 / span;
  const greyE = logExposure(GREY, 0);
  const { hSpeed, toe } = softAnchors();
  const p: Paper = {
    soft: { kind: "soft", mu: greyE, hSpeed, toe },
    hard: { kind: "normal", mu: greyE - probit(SPEED_DENSITY / DMAX) * sigma, sigma },
    baseSoft: 0,
    baseHard: 0,
    black: 10 ** -DMAX,
  };
  const hardFor = (soft: number): number => {
    let lo = -20;
    let hi = 20;
    for (let i = 0; i < 200; i++) {
      const mid = 0.5 * (lo + hi);
      if (fractionAt(p, GREY, soft, mid) < GREY_DENSITY / DMAX) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };
  let lo = -20;
  let hi = 20;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (fractionAt(p, 1, mid, hardFor(mid)) < CLIP_DENSITY / DMAX) lo = mid;
    else hi = mid;
  }
  p.baseSoft = 0.5 * (lo + hi);
  p.baseHard = hardFor(p.baseSoft);
  return p;
}

let solved: Paper | null = null;

/** The one paper. */
export function paper(): Paper {
  solved ??= solve();
  return solved;
}

/** The soft pass alone `x` above its speed point in log10 exposure: the
 *  fitted stroke the source's tests read. */
export function softStroke(x: number): number {
  const s = paper().soft;
  return fraction(s, s.mu + x);
}

/** Reflectance relative to the paper's base of a density fraction, the
 *  paper's black taken to 0: the linear print value. */
export function reflect(f: number): number {
  const black = paper().black;
  const r = 10 ** (-DMAX * f);
  return Math.min(1, Math.max(0, (r - black) / (1 - black)));
}

export interface PaperCurve {
  /** Absolute times of the two passes, stops over their speed-matched times. */
  soft: number;
  hard: number;
  /** Encoded print value of scene value `l`, gamma 1/2.2 (paper.rs `eval`). */
  eval(l: number): number;
  /** Linear print value of scene value `l`. */
  linear(l: number): number;
  /** Density above base. */
  density(l: number): number;
  /** Unexposed paper. */
  white(): number;
  /** The ISO R this split equals, 100 · Δlog10 E. */
  isoRange(): number;
  sceneRangeStops(): number;
  /** The single filter grade it equals, 00 (−1) … 5. */
  grade(): number;
}

const MULTIGRADE_R = [160, 130, 110, 90, 70, 60, 50];

/** The curve of two absolute times (paper.rs `PaperCurve`). */
export function absoluteCurve(soft: number, hard: number): PaperCurve {
  const p = paper();
  const at = (l: number, s = soft, h = hard) => fractionAt(p, l, s, h);
  const isoRange = (): number => {
    const shiftTo = (f: number): number => {
      let lo = -30;
      let hi = 30;
      for (let i = 0; i < 100; i++) {
        const mid = 0.5 * (lo + hi);
        if (at(GREY, soft + mid, hard + mid) < f) lo = mid;
        else hi = mid;
      }
      return 0.5 * (lo + hi);
    };
    return (shiftTo(R_HIGH) - shiftTo(R_LOW)) * LOG10_2 * 100;
  };
  return {
    soft,
    hard,
    eval: (l) => reflect(at(l)) ** (1 / GAMMA),
    linear: (l) => reflect(at(l)),
    density: (l) => DMAX * at(l),
    white: () => reflect(0) ** (1 / GAMMA),
    isoRange,
    sceneRangeStops: () => isoRange() / 100 / LOG10_2 / NEGATIVE_GAMMA,
    grade: () => {
      const r = isoRange();
      if (r >= MULTIGRADE_R[0]) return -1;
      if (r <= MULTIGRADE_R[6]) return 5;
      for (let i = 0; i < 6; i++) {
        const [hi, lo] = [MULTIGRADE_R[i], MULTIGRADE_R[i + 1]];
        if (r <= hi && r >= lo) return i - 1 + (hi - r) / (hi - lo);
      }
      return 5;
    },
  };
}

/** The curve of a split-grade pair, in stops from the base exposure
 *  (paper.rs `SplitGrade::curve`). */
export function curve(soft: number, hard: number): PaperCurve {
  const p = paper();
  return absoluteCurve(p.baseSoft + soft, p.baseHard + hard);
}

/** A grade as the darkroom writes it: 00, 0, ½, 1 … 5 (paper.rs `grade_label`). */
export function gradeLabel(g: number): string {
  if (g < -0.75) return "00";
  const halves = Math.round(Math.max(g, 0) * 2);
  const whole = Math.floor(halves / 2);
  if (halves % 2 === 0) return String(whole);
  return whole === 0 ? "½" : `${whole}½`;
}

/** The contrast reach, in twelfths of a stop of hard over soft. */
const REACH = Math.round(2 * STOP_LIMIT * 12);

const gradeCache = new Map<number, number>();

/** The grade of `c` twelfths of hard light over soft, at any exposure. */
export function gradeOf(c: number): number {
  let g = gradeCache.get(c);
  if (g === undefined) {
    g = curve(-c / 24, c / 24).grade();
    gradeCache.set(c, g);
  }
  return g;
}

/** The contrast, in twelfths, whose grade is nearest `g`, held to the grades' ends. */
export function contrastOfGrade(g: number): number {
  const [soft, hard] = gradeEnds();
  let lo = soft;
  let hi = hard;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (gradeOf(mid) < g) lo = mid + 1;
    else hi = mid;
  }
  return lo > soft && g - gradeOf(lo - 1) < gradeOf(lo) - g ? lo - 1 : lo;
}

let ends: [number, number] | null = null;

/** Where the grades end, in twelfths of hard over soft: the first contrasts,
 *  counted from the base print, whose ISO range reads as the paper's own
 *  ISO_R_SOFT and ISO_R_HARD (paper.rs `grade_ends`). */
export function gradeEnds(): [number, number] {
  if (ends) return ends;
  const range = (c: number) => Math.round(curve(-c / 24, c / 24).isoRange());
  let soft = -REACH;
  for (let c = 0; c >= -REACH; c--) {
    if (range(c) >= ISO_R_SOFT) {
      soft = c;
      break;
    }
  }
  let hard = REACH;
  for (let c = 0; c <= REACH; c++) {
    if (range(c) <= ISO_R_HARD) {
      hard = c;
      break;
    }
  }
  ends = [soft, hard];
  return ends;
}

const meanCache = new Map<number, number>();

/** The mean of the two times, in stops from the base exposure, of the pair
 *  with `c` twelfths of hard over soft that prints the grey card at
 *  GREY_DENSITY: the speed matching of the grades (paper.rs `matched_mean`).
 *  The source rounds it to twenty-fourths of a stop to keep its pairs on a
 *  grid; here it is exact, so a change of grade holds mid-grey exactly. */
export function matchedMean(c: number): number {
  let mean = meanCache.get(c);
  if (mean !== undefined) return mean;
  const p = paper();
  const half = c / 24;
  let lo = -16;
  let hi = 16;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    if (fractionAt(p, GREY, p.baseSoft - half + mid, p.baseHard + half + mid) < GREY_DENSITY / DMAX) lo = mid;
    else hi = mid;
  }
  mean = 0.5 * (lo + hi);
  meanCache.set(c, mean);
  return mean;
}

const finiteOrZero = (v: number): number => (Number.isFinite(v) ? v : 0);

/** The grade a pair is at: hard over soft in whole twelfths, held to the ends. */
export function contrastOf(soft: number, hard: number): number {
  const [lo, hi] = gradeEnds();
  const c = Math.round((finiteOrZero(hard) - finiteOrZero(soft)) * 12);
  return Math.min(hi, Math.max(lo, c));
}

/** The two things a printer sets, read from a pair: the grade (twelfths of
 *  hard over soft) and the exposure time (stops beyond that grade's
 *  speed-matched pair). */
export function readPrint(soft: number, hard: number): { contrast: number; time: number } {
  const contrast = contrastOf(soft, hard);
  const mean = (finiteOrZero(soft) + finiteOrZero(hard)) / 2;
  return { contrast, time: mean - matchedMean(contrast) };
}

/** The pair of a grade and an exposure time (paper.rs `graded` and `shifted`). */
export function pairFor(contrast: number, time: number): { soft: number; hard: number } {
  const mean = time + matchedMean(contrast);
  return { soft: mean - contrast / 24, hard: mean + contrast / 24 };
}
