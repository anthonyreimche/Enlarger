import { describe, expect, it } from "vitest";
import { glslFloat } from "../src/glsl";
import { DEFAULTS, FIELDS, STAGE, TABLE_KEY } from "../src/params";
import { paper } from "../src/paper";
import { allStages, paperStage, takingStage } from "../src/stages";
import { TABLE } from "../src/table";
import { MONO_FILTERS, monoWeights, plateRows, settleWeights } from "../src/taking";

// GLSL ES 3.00's keywords and reserved words that read like a param's name.
const RESERVED = ["filter", "input", "output", "sample", "common", "partition", "active", "half", "fixed", "sizeof", "cast"];

describe("stages", () => {
  it("are the taking filters in scene-linear and the paper at the tone map", () => {
    const taking = takingStage();
    const p = paperStage();
    expect([taking.id, p.id]).toEqual([STAGE.taking, STAGE.paper]);
    expect(taking.phase).toBe("scene-linear");
    expect(p.phase).toBe("tone-map");
    expect(taking.priority).toBeGreaterThan(900);
    expect(allStages().map((s) => s.id)).toEqual([STAGE.taking, STAGE.paper]);
  });

  it("are dormant while the print is off, and global in presets", () => {
    for (const s of allStages()) {
      expect(s.dormantWhen).toEqual({ mode: 0 });
      expect(s.presetScope).toBe("global");
      expect(s.mask).toBeUndefined();
    }
  });

  it("declare every field once, at its default, with no array past the uniform cap", () => {
    const declared = allStages().flatMap((s) => s.uniforms.map((u) => `${s.id}.${u.key}`));
    const want = [...FIELDS.map((f) => `${STAGE[f.stage]}.${f.key}`), `${STAGE.taking}.mode`];
    expect(declared.sort()).toEqual(want.sort());
    for (const s of allStages()) {
      for (const u of s.uniforms) {
        expect(u.length ?? 1).toBeLessThanOrEqual(64);
        expect(RESERVED).not.toContain(u.key);
        const field = FIELDS.find((f) => f.key === u.key);
        expect(u.default).toBe(field ? DEFAULTS[field.param] : 0);
      }
    }
  });

  it("name the print, filter and plate choices as the panel's controls do", () => {
    const names = (stage: ReturnType<typeof allStages>[number], key: string) => stage.uniforms.find((u) => u.key === key)?.display;
    const [taking, paper] = allStages();
    expect(names(taking, "mode")).toEqual({ options: ["Off", "Monochrome", "Plate"] });
    expect(names(paper, "mode")).toEqual({ options: ["Off", "Monochrome", "Plate"] });
    expect(names(taking, "monoFilter")).toEqual({ options: MONO_FILTERS.map((f) => f.label) });
    expect(names(taking, "plateFilters")).toEqual({ options: ["Camera", "Wratten", "Channels"] });
    for (const key of ["red", "blue"]) expect(names(taking, key)).toBeUndefined();
    for (const key of ["soft", "hard"]) expect(names(paper, key)).toBeUndefined();
  });

  it("read the paper from one half-float table", () => {
    expect(paperStage().textures).toEqual([{ key: TABLE_KEY, kind: "lut", format: "r16f", width: TABLE.width, height: TABLE.height }]);
    expect(paperStage().glsl).toContain(`textureSize(${TABLE_KEY}, 0).x == ${TABLE.width}`);
  });

  it("cost at most twelve texel fetches a pixel, and the taking stage none", () => {
    const count = (text: string, word: string) => text.split(word).length - 1;
    const helpers = paperStage().helpers ?? "";
    const perLeft = count(helpers.slice(helpers.indexOf("float enLeft"), helpers.indexOf("float enPrint")), "texelFetch(");
    const perPrint = count(helpers.slice(helpers.indexOf("float enPrint")), "enLeft(");
    const branches = paperStage().glsl.split("} else {").map((b) => count(b, "enPrint("));
    expect(perLeft).toBe(2);
    expect(perPrint).toBe(2);
    expect(Math.max(...branches) * perPrint * perLeft).toBe(12);
    expect(count(`${takingStage().glsl}${takingStage().helpers}`, "texel")).toBe(0);
    for (const s of allStages()) expect(s.passes).toBeUndefined();
  });

  it("carry the model's numbers as literals", () => {
    const helpers = `${takingStage().helpers}\n${paperStage().helpers}`;
    const glsl = paperStage().glsl;
    for (let i = 0; i < 7; i++) for (const w of monoWeights(i)) expect(helpers).toContain(glslFloat(w));
    for (let i = 0; i < 3; i++) for (const row of plateRows(i)) for (const w of row) expect(helpers).toContain(glslFloat(w));
    for (const w of settleWeights()) expect(takingStage().glsl).toContain(glslFloat(w));
    expect(glsl).toContain(glslFloat(paper().baseSoft));
    expect(glsl).toContain(glslFloat(paper().baseHard));
  });

  it("print the scene from before the core shoulder, on photos that have one to undo", () => {
    const glsl = paperStage().glsl;
    const guard = glsl.indexOf("#if SL_PROCESS_VERSION >= 2");
    const gain = glsl.indexOf("lin *= slShoulderGain;");
    expect(guard).toBeGreaterThan(-1);
    expect(gain).toBeGreaterThan(guard);
    expect(glsl.indexOf("#endif", gain)).toBeGreaterThan(gain);
    expect(gain).toBeLessThan(glsl.indexOf("enPrint("));
    expect(takingStage().glsl).not.toContain("slShoulderGain");
  });

  it("write floats GLSL can read", () => {
    expect(glslFloat(1)).toBe("1.0");
    expect(glslFloat(-0.25)).toBe("-0.25");
    expect(glslFloat(1e-7)).toBe("1e-7");
    expect(glslFloat(0)).toBe("0.0");
  });
});
