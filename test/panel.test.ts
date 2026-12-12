// The panel built without React: createElement hands back plain nodes, so the
// tree can be walked for its controls and their handlers called.

import { describe, expect, it } from "vitest";
import { EnlargerPanel } from "../src/Panel";
import { GREY, GREY_DENSITY, NEGATIVE_GAMMA, contrastOfGrade, curve, gradeEnds, gradeOf, readPrint } from "../src/paper";
import { DEFAULTS, STAGE, deriveAll, readParams, type Params } from "../src/params";
import { initRuntime } from "../src/runtime";
import type { ParamScope, SafelightAPI, SegmentedControlProps, SelectProps, SliderProps } from "../src/safelight";
import { MONO_FILTERS } from "../src/taking";
import { fakeI18n } from "./support/fake-i18n";
import { fakeStore, type DevelopSlice } from "./support/fake-store";

interface Node {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

const Slider = () => null;
const Stack = () => null;
const Select = () => null;
const Section = () => null;
const SegmentedControl = () => null;

function walk(node: unknown, visit: (n: Node) => void): void {
  if (!node || typeof node !== "object") return;
  const n = node as Node;
  visit(n);
  for (const c of n.children) walk(c, visit);
}

function rig(over: Partial<Params> = {}) {
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const photo = fakeStore<DevelopSlice>({
    photoId: "p1",
    paramBag: Object.keys(over).length ? deriveAll({ ...DEFAULTS, ...over }) : {},
    setDynParams: (patch) => photo.setState((s) => ({ paramBag: { ...s.paramBag, ...patch } })),
    commitEdit: async (label, options) => void (commits.push(label), details.push(options?.detail)),
  });
  const scope: ParamScope = {
    maskId: null,
    getParam: (k) => photo.getState().paramBag[k],
    getParams: () => photo.getState().paramBag,
    setParams: (patch) => photo.getState().setDynParams(patch),
    commit: (label, options) => void photo.getState().commitEdit(label, options),
  };
  const createElement = (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]): Node => ({
    type,
    props: props ?? {},
    children: children.flat(),
  });
  initRuntime({
    react: { createElement },
    components: { Slider },
    ui: { Stack, Select, Section, SegmentedControl, tokens: {} },
    stores: { useDevelopStore: photo },
    develop: { useParamScope: () => scope },
    i18n: fakeI18n().i18n,
  } as unknown as SafelightAPI);

  const render = () => {
    const sliders: SliderProps[] = [];
    const selects: SelectProps[] = [];
    const segments: SegmentedControlProps[] = [];
    const sections: string[] = [];
    const enabled: unknown[] = [];
    walk(EnlargerPanel(), (n) => {
      if (n.type === Slider) sliders.push(n.props as unknown as SliderProps);
      if (n.type === Select) selects.push(n.props as unknown as SelectProps);
      if (n.type === SegmentedControl) segments.push(n.props as unknown as SegmentedControlProps);
      if (n.type === Section) {
        sections.push(String(n.props.title));
        enabled.push(n.props.enabled);
      }
    });
    return { sliders, selects, segments, sections, enabled };
  };
  const slider = (prefix: string) => {
    const s = render().sliders.find((x) => x.label.startsWith(prefix));
    if (!s) throw new Error(`no slider ${prefix}`);
    return s;
  };
  const params = () => readParams(photo.getState().paramBag);
  return { photo, commits, details, render, slider, params };
}

describe("off", () => {
  it("keeps the print switch outside the sections, which core hides whole while it is Off", () => {
    const { segments, sections, enabled } = rig().render();
    expect(sections).toEqual(["Paper", "Taking filter"]);
    expect(enabled).toEqual([false, false]);
    expect(segments).toHaveLength(1);
    expect(segments[0].value).toBe("off");
    expect(segments[0].options.map((o) => o.label)).toEqual(["Off", "Monochrome", "Plate"]);
    for (const o of segments[0].options) expect(String(o.title).length).toBeGreaterThan(10);
  });

  it("leaves the sections on, with no switch of their own, in Monochrome and Plate", () => {
    for (const mode of [1, 2]) {
      const { enabled } = rig({ mode }).render();
      expect(enabled.length).toBeGreaterThan(0);
      expect(enabled.every((e) => e === true)).toBe(true);
    }
    let switches = 0;
    walk(EnlargerPanel(), (n) => void (n.type === Section && "onEnabledChange" in n.props && switches++));
    expect(switches).toBe(0);
  });

  it("turns the print on with one step, at the base print", () => {
    const r = rig();
    r.render().segments[0].onChange("mono");
    expect(r.params()).toEqual({ ...DEFAULTS, mode: 1 });
    expect(r.photo.getState().paramBag[`${STAGE.taking}.mode`]).toBe(1);
    expect(r.commits).toEqual(["Enlarger print"]);
    expect(r.details).toEqual(["Monochrome"]);
    r.render().segments[0].onChange("mono");
    expect(r.commits).toHaveLength(1);
  });
});

describe("monochrome", () => {
  it("has the paper and a taking filter, no lamps", () => {
    const { sliders, selects, sections } = rig({ mode: 1 }).render();
    expect(sections).toEqual(["Paper", "Taking filter"]);
    expect(sliders.map((s) => s.label)).toEqual(["Grade", "Exposure time"]);
    expect(selects[0].options?.map((o) => o.label)).toEqual(MONO_FILTERS.map((f) => f.label));
    for (const s of sliders) expect(String(s.title).length).toBeGreaterThan(20);
    expect(String(selects[0].title).length).toBeGreaterThan(20);
  });

  it("is a grade slider with the standard value field, resetting to the base print", () => {
    const [soft, hard] = gradeEnds();
    const g = rig({ mode: 1 }).slider("Grade");
    expect(g.hideValue).toBeUndefined();
    expect(g.compact).toBeUndefined();
    expect(g.defaultValue).toBe(Math.round(gradeOf(0) * 10) / 10);
    expect([g.min, g.max]).toEqual([Math.ceil(gradeOf(soft) * 10) / 10, Math.floor(gradeOf(hard) * 10) / 10]);
    expect(g.step).toBe(0.1);
    expect(g.value).toBe(Math.round(gradeOf(0) * 10) / 10);
  });

  it("changes the grade and keeps mid-grey and the time where they are", () => {
    const r = rig({ mode: 1 });
    r.slider("Exposure time").onChange(1);
    r.slider("Grade").onChange(3.8);
    const p = r.params();
    expect(readPrint(p.soft, p.hard).contrast).toBe(contrastOfGrade(3.8));
    expect(readPrint(p.soft, p.hard).time).toBeCloseTo(1, 9);
    const l = GREY * 2 ** (1 / NEGATIVE_GAMMA);
    expect(Math.abs(curve(p.soft, p.hard).density(l) - GREY_DENSITY)).toBeLessThan(1e-6);
    expect(r.slider("Grade").value).toBeCloseTo(3.8, 1);
    r.slider("Grade").onCommit?.();
    expect(r.commits).toEqual(["Enlarger grade"]);
    expect(r.details).toEqual(["Grade 4"]);
  });

  it("changes the time and keeps the grade", () => {
    const r = rig({ mode: 1 });
    r.slider("Grade").onChange(gradeOf(-12));
    r.slider("Exposure time").onChange(-0.75);
    const p = r.params();
    expect(readPrint(p.soft, p.hard)).toEqual({ contrast: -12, time: expect.closeTo(-0.75, 9) });
    expect(r.slider("Exposure time").value).toBe(-0.75);
    expect([r.slider("Exposure time").min, r.slider("Exposure time").max]).toEqual([-3, 3]);
    r.slider("Exposure time").onCommit?.();
    expect(r.commits).toEqual(["Enlarger exposure time"]);
    expect(r.details).toEqual(["Exposure time -0.75"]);
  });

  it("picks a filter with one step", () => {
    const r = rig({ mode: 1 });
    r.render().selects[0].onChange("4");
    expect(r.params().monoFilter).toBe(4);
    expect(r.commits).toEqual(["Enlarger taking filter"]);
    r.render().selects[0].onChange("4");
    expect(r.commits).toHaveLength(1);
  });
});

describe("plate", () => {
  it("adds the taking filters and the two lamps", () => {
    const { sliders, segments, sections } = rig({ mode: 2 }).render();
    expect(sections).toEqual(["Paper", "Taking filters", "Lamps"]);
    expect(sliders.map((s) => s.label)).toEqual(["Grade", "Exposure time", "Red", "Blue"]);
    const taking = segments[1];
    expect(taking.options.map((o) => o.label)).toEqual(["Camera", "Wratten", "Channels"]);
    expect(taking.value).toBe("0");
    expect(String(taking.options[0].title)).toMatch(/typical camera/);
    for (const o of taking.options) expect(String(o.title).length).toBeGreaterThan(30);
  });

  it("sets a lamp in stops, within two either way", () => {
    const r = rig({ mode: 2 });
    const red = r.slider("Red");
    expect([red.min, red.max, red.defaultValue]).toEqual([-2, 2, 0]);
    red.onChange(0.35);
    red.onCommit?.();
    r.slider("Blue").onChange(-1.2);
    r.slider("Blue").onCommit?.();
    expect(r.params()).toMatchObject({ red: 0.35, blue: -1.2 });
    expect(r.commits).toEqual(["Enlarger red lamp", "Enlarger blue lamp"]);
  });

  it("picks the taking filters with one step", () => {
    const r = rig({ mode: 2 });
    r.render().segments[1].onChange("1");
    expect(r.params().plateFilters).toBe(1);
    expect(r.commits).toEqual(["Enlarger taking filters"]);
  });

  it("switches back to monochrome keeping the paper", () => {
    const r = rig({ mode: 2, soft: -0.5, hard: 0.5, red: 1 });
    r.render().segments[0].onChange("mono");
    expect(r.params()).toEqual({ ...DEFAULTS, mode: 1, soft: -0.5, hard: 0.5, red: 1 });
    expect(r.commits).toEqual(["Enlarger print"]);
  });
});
