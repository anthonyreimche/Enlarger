// The Develop panel: the print switch, then the paper (grade and exposure
// time), the taking filter or filters and, for a plate, the two lamps. Grade
// and time are what a printer sets; the bag holds the two exposures they make
// (paper.ts `pairFor`), so moving one leaves the other, and the print's
// mid-grey, where they were. Sliders write live and commit on release; a
// choice commits once.

import type { ReactElement } from "react";
import { STOP_LIMIT, contrastOfGrade, gradeEnds, gradeLabel, gradeOf, pairFor, readPrint } from "./paper";
import { LAMP_LIMIT, MODE, MODE_NAMES, deriveAll, readParams, type Params } from "./params";
import { api, h } from "./runtime";
import { MONO_FILTERS, PLATE_FILTERS } from "./taking";

/** Exposure time and the lamps move in twentieths of a stop. */
const STOP_STEP = 0.05;

const MODES = [
  { value: "off", mode: MODE.off, label: MODE_NAMES[MODE.off], title: "Leave the photo as it is" },
  { value: "mono", mode: MODE.mono, label: MODE_NAMES[MODE.mono], title: "Print the photo on black-and-white paper, through a contrast filter" },
  { value: "plate", mode: MODE.plate, label: MODE_NAMES[MODE.plate], title: "Print three plates, taken through red, green and blue, as one colour print" },
] as const;

const PLATE_TITLES = [
  "The plates take the photo's own colours: a typical camera's colour matrix (a fixed one, not your camera's), undone",
  "Red 25, green 58 and blue 47 glass in front of a typical camera's channels: the softer palette of the early three-colour process",
  "Each plate takes one of a typical camera's channels as it recorded them, without its colour matrix: calmer colour",
];

const GRADE_TITLE =
  "The paper's contrast, from grade 00 (softest) to 5 (hardest), made from a soft and a hard exposure. Mid-grey stays where it is.";
const TIME_TITLE = "Printing time in stops: more time prints darker. A stop of time moves the print about 1.7 stops of the scene.";
const FILTER_TITLE = "A coloured filter over the lens when the negative was taken: it lightens its own colour and darkens the opposite";
const RED_TITLE = "Light through the red plate, in stops: more prints redder, less prints more cyan";
const BLUE_TITLE = "Light through the blue plate, in stops: more prints bluer, less prints more yellow";

/** Core's Slider prints its value raw, so a value off the step shows snapped. */
const snap = (v: number): number => Number((Math.round(v / STOP_STEP) * STOP_STEP).toFixed(2));

export function EnlargerPanel(): ReactElement {
  const { Slider } = api().components;
  const { Select, SegmentedControl, Section, Stack } = api().ui;
  const scope = api().develop.useParamScope();
  const t = api().i18n.useT();
  const p = readParams(scope.getParams());

  // Drags outrun React's renders, so a change starts from the bag the scope
  // holds now, not this render's snapshot.
  const live = (): Params => readParams(scope.getParams());
  const write = (next: Params) => scope.setParams(deriveAll(next));
  const commit = (what: string, detail?: string) => scope.commit(`Enlarger ${what}`, { detail });

  const setMode = (value: string) => {
    const choice = MODES.find((m) => m.value === value);
    if (!choice || choice.mode === live().mode) return;
    write({ ...live(), mode: choice.mode });
    commit("print", choice.label);
  };

  const printSwitch = h(SegmentedControl, {
    key: "print",
    value: MODES.find((m) => m.mode === p.mode)?.value ?? "off",
    size: "sm",
    options: MODES.map(({ value, label, title }) => ({ value, label: t(label), title: t(title) })),
    onChange: setMode,
  });

  const inset = { padding: 12 };

  const print = readPrint(p.soft, p.hard);
  const [softEnd, hardEnd] = gradeEnds();
  const tenths = (g: number) => Math.round(g * 10) / 10;
  const setPair = (contrast: number, time: number) => write({ ...live(), ...pairFor(contrast, time) });

  const grade = h(Slider, {
    key: "grade",
    label: t("Grade"),
    value: tenths(gradeOf(print.contrast)),
    min: Math.ceil(gradeOf(softEnd) * 10) / 10,
    max: Math.floor(gradeOf(hardEnd) * 10) / 10,
    step: 0.1,
    defaultValue: tenths(gradeOf(0)),
    title: t(GRADE_TITLE),
    onChange: (g: number) => {
      const now = live();
      setPair(contrastOfGrade(g), readPrint(now.soft, now.hard).time);
    },
    onCommit: () => commit("grade", `Grade ${gradeLabel(gradeOf(readPrint(live().soft, live().hard).contrast))}`),
  });

  const time = h(Slider, {
    key: "time",
    label: t("Exposure time"),
    value: snap(Math.min(STOP_LIMIT, Math.max(-STOP_LIMIT, print.time))),
    min: -STOP_LIMIT,
    max: STOP_LIMIT,
    step: STOP_STEP,
    defaultValue: 0,
    title: t(TIME_TITLE),
    onChange: (t: number) => {
      const now = live();
      setPair(readPrint(now.soft, now.hard).contrast, t);
    },
    onCommit: () => {
      const stops = snap(readPrint(live().soft, live().hard).time);
      commit("exposure time", `Exposure time ${stops > 0 ? "+" : ""}${stops}`);
    },
  });

  const lamp = (key: "red" | "blue", label: string, title: string) =>
    h(Slider, {
      key,
      label: t(label),
      value: snap(p[key]),
      min: -LAMP_LIMIT,
      max: LAMP_LIMIT,
      step: STOP_STEP,
      defaultValue: 0,
      title: t(title),
      onChange: (v: number) => write({ ...live(), [key]: v }),
      onCommit: () => commit(`${label.toLowerCase()} lamp`),
    });

  const monoFilter = h(Select, {
    key: "filter",
    value: String(p.monoFilter),
    ariaLabel: t("Taking filter"),
    title: t(FILTER_TITLE),
    options: MONO_FILTERS.map((f, i) => ({ value: String(i), label: t(f.label) })),
    onChange: (v: string) => {
      const i = Number(v);
      if (i === live().monoFilter) return;
      write({ ...live(), monoFilter: i });
      commit("taking filter", MONO_FILTERS[i]?.label ?? v);
    },
  });

  const plateFilters = h(SegmentedControl, {
    key: "plates",
    value: String(p.plateFilters),
    size: "sm",
    options: PLATE_FILTERS.map((f, i) => ({ value: String(i), label: t(f.label), title: t(PLATE_TITLES[i]) })),
    onChange: (v: string) => {
      const i = Number(v);
      if (i === live().plateFilters) return;
      write({ ...live(), plateFilters: i });
      commit("taking filters", PLATE_FILTERS[i]?.label ?? v);
    },
  });

  const plate = p.mode === MODE.plate;
  // The switch stays outside the sections: they follow it, and it turns them back on.
  const enabled = p.mode !== MODE.off;
  return h(
    Stack,
    { gap: 6, style: inset },
    printSwitch,
    h(Section, { key: "paper", title: t("Paper"), enabled }, h(Stack, { gap: 2 }, grade, time)),
    plate
      ? h(Section, { key: "taking", title: t("Taking filters"), enabled }, plateFilters)
      : h(Section, { key: "taking", title: t("Taking filter"), enabled }, monoFilter),
    plate
      ? h(
          Section,
          { key: "lamps", title: t("Lamps"), enabled },
          h(Stack, { gap: 2 }, lamp("red", "Red", RED_TITLE), lamp("blue", "Blue", BLUE_TITLE)),
        )
      : null,
  );
}
