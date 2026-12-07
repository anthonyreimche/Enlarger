import { afterEach, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import pkg from "../package.json";
import { activate, deactivate } from "../src/index";
import { EnlargerPanel } from "../src/Panel";
import { DEFAULTS, EXT_ID, STAGE, TABLE_KEY, deriveAll, resetPatch } from "../src/params";
import type { PanelContribution, ProcessingStageContribution, SafelightAPI, StageTextureData } from "../src/safelight";
import { TABLE } from "../src/table";
import { type DevelopSlice, fakeStore } from "./support/fake-store";

function fakeApi() {
  const stages: ProcessingStageContribution[] = [];
  const panels: PanelContribution[] = [];
  const unregistered: string[] = [];
  const textures: [string, string, StageTextureData | null][] = [];
  const patches: Record<string, unknown>[] = [];
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const develop = fakeStore<DevelopSlice>({
    photoId: null,
    paramBag: {},
    setDynParams: (patch) => {
      patches.push(patch);
      develop.setState((s) => ({ paramBag: { ...s.paramBag, ...patch } }));
    },
    commitEdit: async (label, options) => void (commits.push(label), details.push(options?.detail)),
  });
  const api = {
    version: 1,
    extensionId: EXT_ID,
    registerProcessingStage: (c: ProcessingStageContribution) => void stages.push(c),
    unregisterProcessingStage: (id: string) => void unregistered.push(id),
    setStageTexture: (stageId: string, key: string, tex: StageTextureData | null) => void textures.push([stageId, key, tex]),
    registerPanel: (c: PanelContribution) => void panels.push(c),
    stores: { useDevelopStore: develop },
  } as unknown as SafelightAPI;
  return { api, stages, panels, unregistered, textures, patches, commits, details, develop };
}

const PRINTED = { ...DEFAULTS, mode: 2, soft: -0.5, hard: 0.25, red: 0.3 };

describe("manifest", () => {
  it("matches the package and the stage ids", () => {
    expect(manifest.id).toBe(EXT_ID);
    expect(manifest.version).toBe(pkg.version);
    expect(manifest.version).toBe("1.0.0");
    expect(manifest.license).toBe("GPL-3.0-or-later");
    expect(pkg.license).toBe("GPL-3.0-or-later");
    expect(manifest.minAppVersion).toBe("3.2.10");
  });
});

describe("activate", () => {
  afterEach(() => deactivate());

  it("registers both stages, supplies the paper's table and adds the Develop panel", () => {
    const f = fakeApi();
    activate(f.api);
    expect(f.stages.map((s) => s.id)).toEqual([STAGE.taking, STAGE.paper]);
    expect(f.textures).toHaveLength(1);
    const [stageId, key, tex] = f.textures[0];
    expect([stageId, key]).toEqual([STAGE.paper, TABLE_KEY]);
    expect(tex).toMatchObject({ width: TABLE.width, height: TABLE.height, format: "r16f", version: 1 });
    expect(f.panels).toHaveLength(1);
    expect(f.panels[0]).toMatchObject({
      id: `${EXT_ID}.panel`,
      title: "Enlarger",
      component: EnlargerPanel,
      modules: ["develop"],
      defaultDock: { module: "develop", direction: "right", order: 13, width: 280 },
    });
  });

  it("resets the print in one commit", () => {
    const f = fakeApi();
    activate(f.api);
    f.develop.setState({ paramBag: deriveAll(PRINTED) });
    f.panels[0].onReset?.();
    expect(f.develop.getState().paramBag).toEqual(resetPatch());
    expect(f.commits).toEqual(["Enlarger reset"]);
    expect(f.details).toEqual(["All settings"]);
  });

  it("writes no params of its own when a bag arrives with one stage's keys", () => {
    const f = fakeApi();
    activate(f.api);
    f.develop.setState({ paramBag: { [`${STAGE.taking}.mode`]: 2 } });
    f.develop.setState({ paramBag: { [`${STAGE.paper}.mode`]: 1 } });
    expect(f.patches).toHaveLength(0);
  });

  it("drops the stages and stops listening on deactivate", () => {
    const f = fakeApi();
    activate(f.api);
    deactivate();
    expect(f.unregistered).toEqual([STAGE.taking, STAGE.paper]);
    f.develop.setState({ paramBag: { [`${STAGE.paper}.mode`]: 1 } });
    expect(f.patches).toHaveLength(0);
  });
});
