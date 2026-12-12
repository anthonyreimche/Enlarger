// Enlarger in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel reads it through api.i18n, and the panel's
// registered title Safelight translates under the same key. Every locale file
// translates every key the extension shows.

/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import { activate, deactivate } from "../src/index";
import { EnlargerPanel } from "../src/Panel";
import { DEFAULTS, deriveAll } from "../src/params";
import type { PanelContribution, ParamScope, SafelightAPI, SegmentedControlProps, SelectProps, SliderProps } from "../src/safelight";
import { fakeI18n } from "./support/fake-i18n";
import { fakeStore, type DevelopSlice } from "./support/fake-store";

// The tests run without Node's types, so the locale files come through Vite.
const LOCALES = import.meta.glob<Record<string, string>>("../locales/*.json", { eager: true, import: "default" });
const codeOf = (path: string) => path.replace(/^.*\/|\.json$/g, "");
const locale = (code: string): Record<string, string> => {
  const found = Object.entries(LOCALES).find(([path]) => codeOf(path) === code);
  if (!found) throw new Error(`no locales/${code}.json`);
  return found[1];
};
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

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

/** The panel's controls in `mode`, drawn without React, and the extension's
 *  registered panels. */
function draw(mode: number, language = { language: "en", messages: {} as Record<string, string> }) {
  const { i18n, asked } = fakeI18n(language);
  const photo = fakeStore<DevelopSlice>({
    photoId: "p1",
    paramBag: deriveAll({ ...DEFAULTS, mode }),
    setDynParams: (patch) => photo.setState((s) => ({ paramBag: { ...s.paramBag, ...patch } })),
    commitEdit: async () => {},
  });
  const scope: ParamScope = {
    maskId: null,
    getParam: (k) => photo.getState().paramBag[k],
    getParams: () => photo.getState().paramBag,
    setParams: (patch) => photo.getState().setDynParams(patch),
    commit: () => {},
  };
  const panels: PanelContribution[] = [];
  const createElement = (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]): Node => ({
    type,
    props: props ?? {},
    children: children.flat(),
  });
  activate({
    react: { createElement },
    components: { Slider },
    ui: { Stack, Select, Section, SegmentedControl, tokens: {} },
    stores: { useDevelopStore: photo },
    develop: { useParamScope: () => scope },
    registerProcessingStage: () => {},
    unregisterProcessingStage: () => {},
    setStageTexture: () => {},
    registerPanel: (c: PanelContribution) => void panels.push(c),
    i18n,
  } as unknown as SafelightAPI);
  const sliders: SliderProps[] = [];
  const selects: SelectProps[] = [];
  const segments: SegmentedControlProps[] = [];
  const sections: string[] = [];
  walk(EnlargerPanel(), (n) => {
    if (n.type === Slider) sliders.push(n.props as unknown as SliderProps);
    if (n.type === Select) selects.push(n.props as unknown as SelectProps);
    if (n.type === SegmentedControl) segments.push(n.props as unknown as SegmentedControlProps);
    if (n.type === Section) sections.push(String(n.props.title));
  });
  deactivate();
  return { asked, panels, sliders, selects, segments, sections };
}

/** Every key Enlarger shows: what it registers, and what its panel asks for
 *  with the print off, in Monochrome and in Plate. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name]);
  for (const mode of [0, 1, 2]) {
    const { asked, panels } = draw(mode);
    for (const p of panels) keys.add(p.title);
    for (const k of asked) keys.add(k);
  }
  return keys;
}

describe("Enlarger in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = Object.keys(LOCALES).map(codeOf).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("shows its switch, sections, sliders and filters in the language in use", () => {
    const de = locale("de");
    const { sliders, selects, segments, sections } = draw(2, { language: "de", messages: de });
    expect(segments[0].options.map((o) => o.label)).toEqual([de.Off, de.Monochrome, de.Plate]);
    expect(sections).toEqual([de.Paper, de["Taking filters"], de.Lamps]);
    expect(sliders.map((s) => s.label)).toEqual([de.Grade, de["Exposure time"], de.Red, de.Blue]);
    expect(selects).toHaveLength(0);
    const mono = draw(1, { language: "de", messages: de });
    expect(mono.selects[0].ariaLabel).toBe(de["Taking filter"]);
    expect(mono.selects[0].options?.[1].label).toBe(de["Yellow (#8)"]);
  });
});
