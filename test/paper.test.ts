// The paper model against the numbers of the source it is ported from
// (Mimizan, crates/mimizan-core/src/paper.rs, `mod tests`): the same anchors,
// the same measured grade-00 stroke, the same ISO ranges and grade ends.

import { describe, expect, it } from "vitest";
import {
  CLIP_DENSITY,
  GREY,
  GREY_DENSITY,
  ISO_R_HARD,
  ISO_R_SOFT,
  NEGATIVE_GAMMA,
  SPEED_DENSITY,
  STOP_LIMIT,
  absoluteCurve,
  contrastOf,
  curve,
  erfc,
  gradeEnds,
  gradeLabel,
  contrastOfGrade,
  gradeOf,
  matchedMean,
  pairFor,
  phi,
  readPrint,
  softStroke,
} from "../src/paper";

describe("erfc and the normal CDF", () => {
  it("match tabulated values", () => {
    const cases: [number, number][] = [
      [0, 1],
      [0.5, 0.4795001221869535],
      [1, 0.15729920705028513],
      [2, 0.004677734981047266],
      [3, 2.209049699858544e-5],
      [-1, 1.8427007929497148],
    ];
    for (const [x, want] of cases) expect(Math.abs(erfc(x) - want) / want, `erfc(${x})`).toBeLessThan(1e-12);
    expect(phi(1.2815515655446004)).toBeCloseTo(0.9, 12);
    expect(phi(-2.053748910631823)).toBeCloseTo(0.02, 12);
  });
});

describe("anchors and ranges (paper.rs anchors_and_ranges)", () => {
  const c = curve(0, 0);

  it("puts the grey card and the clip where the anchors say at the base exposure", () => {
    expect(Math.abs(c.density(GREY) - GREY_DENSITY)).toBeLessThan(1e-9);
    expect(Math.abs(c.density(1) - CLIP_DENSITY)).toBeLessThan(1e-9);
    expect(c.white()).toBe(1);
    expect(c.eval(0)).toBe(0);
    expect(c.eval(1)).toBeLessThan(1);
    expect(c.eval(1)).toBeGreaterThan(0.85);
  });

  it("gives each pass alone its speed point and ISO range", () => {
    const softOnly = absoluteCurve(0, -60);
    const hardOnly = absoluteCurve(-60, 0);
    expect(Math.abs(softOnly.density(GREY) - SPEED_DENSITY)).toBeLessThan(1e-9);
    expect(Math.abs(hardOnly.density(GREY) - SPEED_DENSITY)).toBeLessThan(1e-9);
    expect(Math.abs(softOnly.isoRange() - ISO_R_SOFT)).toBeLessThan(0.01);
    expect(Math.abs(hardOnly.isoRange() - ISO_R_HARD)).toBeLessThan(0.01);
    expect(gradeLabel(softOnly.grade())).toBe("00");
    expect(gradeLabel(hardOnly.grade())).toBe("5");
  });

  it("follows the measured grade-00 stroke", () => {
    const cases: [number, number][] = [
      [0, 0.3],
      [0.2, 0.411751],
      [0.4, 0.525649],
      [0.8, 0.768536],
      [1.2, 0.952068],
    ];
    for (const [x, want] of cases) expect(Math.abs(softStroke(x) - want), `x ${x}`).toBeLessThan(1e-5);
  });

  it("lands the base split near grade 2, a little over five scene stops", () => {
    expect(c.grade()).toBeGreaterThanOrEqual(1.7);
    expect(c.grade()).toBeLessThanOrEqual(2.0);
    expect(c.sceneRangeStops()).toBeGreaterThanOrEqual(5.0);
    expect(c.sceneRangeStops()).toBeLessThanOrEqual(5.4);
    expect(gradeLabel(c.grade())).toBe("2");
  });
});

describe("the tone scale (paper.rs monotone_and_time_is_scene)", () => {
  it("is monotone and bounded for any pair of times in range", () => {
    for (const [s, h] of [[0, 0], [-3, 3], [3, -3], [1.5, -0.5], [-3, -3], [3, 3]]) {
      const c = curve(s, h);
      let last = -1;
      for (let i = 0; i <= 4000; i++) {
        const v = c.eval(i / 4000);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        expect(v, `${s},${h} at ${i}`).toBeGreaterThanOrEqual(last - 1e-12);
        last = v;
      }
    }
  });

  it("takes a stop of time on both passes as 1/0.6 stops of scene the other way", () => {
    const c = curve(0.3, -0.2);
    const shifted = curve(0.9, 0.4);
    for (const l of [0.01, 0.05, 0.18, 0.4, 0.9]) {
      expect(Math.abs(shifted.eval(l) - c.eval(l * 2 ** (-0.6 / NEGATIVE_GAMMA)))).toBeLessThan(1e-9);
    }
  });

  it("prints a value above the clip lighter, towards the paper's white", () => {
    const base = curve(0, 0);
    let last = base.eval(1);
    for (let i = 1; i <= 60; i++) {
      const v = base.eval(1 + 0.05 * i);
      expect(v).toBeGreaterThan(last);
      expect(v).toBeLessThan(1);
      last = v;
    }
    expect(base.eval(Number.NaN)).toBe(base.eval(1));
  });
});

describe("soft light is the highlights, hard light the shadows (paper.rs)", () => {
  it("moves its own end of the scale", () => {
    const [zoneIII, zoneVII] = [GREY / 4, GREY * 4];
    const base = curve(0, 0);
    const soft = curve(1, 0);
    const hard = curve(0, -1);
    const dSoft = [base.eval(zoneVII) - soft.eval(zoneVII), base.eval(zoneIII) - soft.eval(zoneIII)];
    const dHard = [hard.eval(zoneVII) - base.eval(zoneVII), hard.eval(zoneIII) - base.eval(zoneIII)];
    expect(dSoft[0]).toBeGreaterThan(4 * dSoft[1]);
    expect(dHard[1]).toBeGreaterThan(10 * dHard[0]);
    expect(curve(0, 1).grade()).toBeGreaterThan(base.grade());
    expect(soft.grade()).toBeLessThan(base.grade());
    expect(hard.grade()).toBeLessThan(base.grade());
  });
});

describe("grades (paper.rs the_grades_end_where_the_range_is_the_papers)", () => {
  const range = (c12: number) => curve(-c12 / 24, c12 / 24).isoRange();

  it("end where the pair's ISO range reads as the paper's own", () => {
    const [soft, hard] = gradeEnds();
    expect(soft).toBeLessThan(0);
    expect(hard).toBeGreaterThan(0);
    expect(Math.round(range(soft))).toBe(ISO_R_SOFT);
    expect(Math.round(range(hard))).toBe(ISO_R_HARD);
    expect(Math.round(range(soft + 1))).toBeLessThan(ISO_R_SOFT);
    expect(Math.round(range(hard - 1))).toBeGreaterThan(ISO_R_HARD);
    for (let c = soft; c < hard; c++) expect(range(c + 1)).toBeLessThan(range(c));
    expect(gradeLabel(gradeOf(soft))).toBe("00");
    expect(gradeLabel(gradeOf(hard))).toBe("5");
    expect(soft).toBeGreaterThan(-2 * STOP_LIMIT * 12);
    expect(hard).toBeLessThan(2 * STOP_LIMIT * 12);
  });

  it("turn back into the contrast nearest them, held to the ends", () => {
    const [soft, hard] = gradeEnds();
    for (const c of [soft, -10, 0, 7, hard]) expect(contrastOfGrade(gradeOf(c))).toBe(c);
    expect(contrastOfGrade(-5)).toBe(soft);
    expect(contrastOfGrade(9)).toBe(hard);
    expect(gradeOf(contrastOfGrade(2.5))).toBeCloseTo(2.5, 1);
  });

  it("are written as the darkroom writes them", () => {
    expect(gradeLabel(-1)).toBe("00");
    expect(gradeLabel(2)).toBe("2");
    expect(gradeLabel(2.4)).toBe("2½");
    expect(gradeLabel(0.3)).toBe("½");
    expect(gradeLabel(-0.2)).toBe("0");
    expect(gradeLabel(4.8)).toBe("5");
  });

  it("name every half grade from 00 to 5 somewhere between the ends", () => {
    const [soft, hard] = gradeEnds();
    const names = new Set<string>();
    for (let c = soft; c <= hard; c++) names.add(gradeLabel(gradeOf(c)));
    expect([...names]).toEqual(["00", "0", "½", "1", "1½", "2", "2½", "3", "3½", "4", "4½", "5"]);
  });
});

describe("grade and exposure time (paper.rs graded, shifted)", () => {
  it("leaves the print's mid-grey where it is when the grade changes", () => {
    const [soft, hard] = gradeEnds();
    for (const time of [-1, 0, 1]) {
      const l = GREY * 2 ** (time / NEGATIVE_GAMMA);
      let worst = 0;
      for (let c = soft; c <= hard; c++) {
        const pair = pairFor(c, time);
        worst = Math.max(worst, Math.abs(curve(pair.soft, pair.hard).density(l) - GREY_DENSITY));
      }
      expect(worst, `time ${time}`).toBeLessThan(1e-6);
    }
  });

  it("matches the base print to itself", () => {
    expect(Math.abs(matchedMean(0))).toBeLessThan(1e-9);
    expect(pairFor(0, 0).soft).toBeCloseTo(0, 9);
    expect(pairFor(0, 0).hard).toBeCloseTo(0, 9);
  });

  it("reads a pair back as the grade and time it was made from", () => {
    const [soft, hard] = gradeEnds();
    for (const c of [soft, -7, 0, 5, hard]) {
      for (const time of [-STOP_LIMIT, -0.35, 0, 1.25, STOP_LIMIT]) {
        const pair = pairFor(c, time);
        const back = readPrint(pair.soft, pair.hard);
        expect(back.contrast).toBe(c);
        expect(back.time).toBeCloseTo(time, 9);
      }
    }
  });

  it("keeps the grade's name at every exposure time", () => {
    for (const c of [-20, 0, 9]) {
      const names = [-2, 0, 2].map((t) => {
        const p = pairFor(c, t);
        return gradeLabel(curve(p.soft, p.hard).grade());
      });
      expect(new Set(names).size).toBe(1);
    }
  });

  it("holds the contrast of a pair to the grade ends and takes a broken pair as the base", () => {
    const [soft, hard] = gradeEnds();
    expect(contrastOf(-9, 9)).toBe(hard);
    expect(contrastOf(9, -9)).toBe(soft);
    const broken = readPrint(Number.NaN, Number.POSITIVE_INFINITY);
    expect(broken.contrast).toBe(0);
    expect(broken.time).toBeCloseTo(0, 9);
  });
});
