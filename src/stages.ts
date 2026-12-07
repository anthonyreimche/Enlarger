// The two stages. The taking stage makes what reaches the paper from the
// photo's colours: one grey through a contrast filter, or three plates and
// their lamps. It runs late in scene-linear, after Black & White's
// conversion, so colour tools there act as the scene in front of the camera.
// The paper stage prints it at the tone map, from the scene as it was before
// the core shoulder: it hands the display transform the print's linear
// reflectance, the paper's black at 0 and its white at 1.
// Neither runs passes; the paper reads its one table with two texel fetches a
// pass and a channel.

import { PAPER_GLSL, PAPER_HELPERS, TAKING_GLSL, TAKING_HELPERS } from "./glsl";
import { FIELDS, MODE, STAGE, TABLE_KEY, type FieldSpec, type StageName } from "./params";
import type { ProcessingStageContribution, UniformDeclaration } from "./safelight";
import { TABLE } from "./table";

const uniform = (f: FieldSpec): UniformDeclaration => ({
  key: f.key,
  glslType: f.type,
  default: f.def,
  range: { min: f.min, max: f.max, ...(f.type === "int" ? { step: 1 } : {}) },
  label: f.label,
  ...(f.names ? { display: { options: [...f.names] } } : {}),
});

function uniforms(stage: StageName): UniformDeclaration[] {
  const own = FIELDS.filter((f) => f.stage === stage).map(uniform);
  const mode = FIELDS.find((f) => f.param === "mode");
  return stage === "taking" && mode ? [uniform(mode), ...own] : own;
}

export function takingStage(): ProcessingStageContribution {
  return {
    id: STAGE.taking,
    name: "Enlarger taking filters",
    phase: "scene-linear",
    priority: 950,
    glsl: TAKING_GLSL,
    helpers: TAKING_HELPERS,
    uniforms: uniforms("taking"),
    presetScope: "global",
    dormantWhen: { mode: MODE.off },
  };
}

export function paperStage(): ProcessingStageContribution {
  return {
    id: STAGE.paper,
    name: "Enlarger paper",
    // Last at the tone map, so a look stage there is part of the negative.
    phase: "tone-map",
    priority: 900,
    glsl: PAPER_GLSL,
    helpers: PAPER_HELPERS,
    uniforms: uniforms("paper"),
    textures: [{ key: TABLE_KEY, kind: "lut", format: "r16f", width: TABLE.width, height: TABLE.height }],
    presetScope: "global",
    dormantWhen: { mode: MODE.off },
  };
}

export function allStages(): ProcessingStageContribution[] {
  return [takingStage(), paperStage()];
}
